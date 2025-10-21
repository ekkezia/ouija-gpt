const REPLICATE_PROXY =
  'https://itp-ima-replicate-proxy.web.app/api/create_n_get';

let responses = [];

// === replicate helper ===
async function callReplicateModel(token, modelVersion, inputObj) {
  document.getElementById('micBtn').disabled = true;
  const response = await fetch(REPLICATE_PROXY, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: modelVersion || 'openai/gpt-5',
      input: inputObj,
    }),
  });
  const data = await response.json();
  return data.output?.join('') || 'The spirit is silent...';
}

// === elements ===
const askBtn = document.getElementById('askBtn');
const micBtn = document.getElementById('micBtn');
const questionInput = document.getElementById('question');
const questionDivEl = document.getElementById('questionDiv');
const answerDivEl = document.getElementById('answerDiv');
const tokenInput = document.getElementById('token');

// load saved token if exists
const savedToken = localStorage.getItem('replicate_token');
if (savedToken) tokenInput.value = savedToken;

// auto-save token as user types
tokenInput.addEventListener('input', (e) => {
  localStorage.setItem('replicate_token', e.target.value.trim());
});

let hasFinishedAnswering = false;

async function askQuestion(question, token) {
  hasFinishedAnswering = false; // reset for each question

  if (!token) {
    alert('Please enter your Replicate token first.');
    return;
  }
  if (!question) return;

  document.getElementById('micBtn').textContent = '☁️ Loading...';

  const reply = await callReplicateModel(token, 'openai/gpt-5', {
    prompt: `You are a mysterious ghost answering a Ouija question.
    Please answer at most with 20 characters in a cryptic and brief manner but you can omit the whitespace when you're counting the 20 characters limit. Please only use words with characters from A-Z that do not use J, Q, Z, G, V. No punctuation or numbers or special characters. Only answer in capital letter. Answer with juicy answer and be sassy.
    The question is: "${question}"`,
    //   prompt: `You are a mysterious ghost answering a Ouija question.
    // Please answer just with YA for Yes and NO for No. The question is: "${question}"`,
  });

  // let reply = 'ABCDEFHIKLMNOPRSTUVWY'; //tester

  // on get response, send to Arduino
  if (arduinoWriter && reply && !hasFinishedAnswering) {
    const encoder = new TextEncoder();
    for (let char of reply) {
      answerDivEl.innerHTML += char;

      playBeep(char);
      arduinoWriter.write(encoder.encode(char)); // send one char at a time

      console.log('Sent to Arduino:', char);
      await new Promise((r) => setTimeout(r, 2000)); // optional small delay
    }
    hasFinishedAnswering = true;
    playLongBeep(); // signal end of message
    await arduinoWriter.write(encoder.encode('STOP')); // stop the light indicator

    document.getElementById('micBtn').disabled = false;
    document.getElementById('micBtn').textContent = '🔴 Speak';

    console.log('Sent to Arduino: - (end of message)');
  }

  // spooky typing effect
  if (!arduinoWriter) {
    for (let i = 0; i < reply.length; i++) {
      answerDivEl.innerHTML += reply[i];

      await new Promise((r) => setTimeout(r, 2000)); // optional small delay
    }
  }
}

// send input on ENTER
document.getElementById('question').addEventListener('keydown', async (e) => {
  if (e.key === 'Enter') {
    const question = questionInput.value.trim();
    const token = tokenInput.value.trim();
    await askQuestion(question, token);
  }
});

// --- ASK button ---
// askBtn.addEventListener('click', async () => {
//   const question = questionInput.value.trim();
//   const token = tokenInput.value.trim();
//   await askQuestion(question, token);
// });

// --- MIC button ---
let recognition = null;
let isRecording = false;

micBtn.addEventListener('click', () => {
  if (isRecording) {
    stopMic();
  } else {
    startMic();
  }
});

// --- SPEAK MIC FUNCTION ---
function startMic() {
  playLongBeep();
  document.getElementById('micBtn').textContent = '🦻 Listening...';
  questionDivEl.innerHTML += '<br>';
  answerDivEl.innerHTML += '<br>';

  if (isRecording) return; // already recording
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert('Speech recognition not supported in this browser.');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.start();
  isRecording = true;

  recognition.onresult = async (event) => {
    const spokenText = event.results[0][0].transcript;
    questionInput.value = spokenText;
    questionDivEl.innerHTML += spokenText;

    const token = tokenInput.value.trim();
    await askQuestion(spokenText, token);
  };

  recognition.onerror = (event) => {
    questionDivEl.textContent = `😶‍🌫️ Error: ${event.error}`;
    isRecording = false;
  };

  recognition.onend = () => {
    isRecording = false;
    document.getElementById('micBtn').textContent = '💭 Loading...';
  };
}

// --- STOP MIC ---
function stopMic() {
  if (recognition && isRecording) {
    recognition.stop();
    isRecording = false;
  }
}

// ARDUINO CONNECTION
let port;
let reader;
let arduinoWriter;
document.getElementById('connect').addEventListener('click', async () => {
  try {
    // Request serial port
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 });
    arduinoWriter = port.writable.getWriter();
    console.log('Arduino connected!');
    document.getElementById('connect').textContent = '🔗 Connected';

    // read the Arduino serial after connecting
    reader = port.readable.getReader();
    readArduinoLoop();
  } catch (err) {
    console.error('Failed to connect', err);
  }
});

// ARDUINO SERIAL READER
async function readArduinoLoop() {
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        const msg = decoder.decode(value).trim();
        console.log('📩 From Arduino:', msg);

        // Trigger mic via serial
        if (msg.includes('RECORD')) {
          startMic();
        } else if (msg.includes('STOP')) {
          stopMic();
        }
      }
    }
  } catch (err) {
    console.error('⚠️ Read error:', err);
  } finally {
    reader.releaseLock();
  }
}

function playLongBeep() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = 'sine'; // you can try 'square' or 'triangle' too
  oscillator.frequency.value = 440; // pitch in Hz
  gainNode.gain.value = 0.1; // volume

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.1); // 100ms beep
}

let beepKey = {
  A: 400,
  B: 450,
  C: 500,
  D: 550,
  E: 600,
  F: 650,
  H: 700,
  I: 750,
  K: 800,
  L: 850,
  M: 900,
  N: 950,
  O: 1000,
  P: 1050,
  R: 1100,
  S: 1150,
  T: 1200,
  U: 1250,
  W: 1300,
  Y: 1350,
};

function playBeep(message = 'A') {
  if (!beepKey[message]) return;

  console.log('Beep for message:', message);
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = 'sine'; // you can try 'square' or 'triangle' too
  oscillator.frequency.value = beepKey[message]; // pitch in Hz // make the pitch different depending on message
  gainNode.gain.value = 0.1; // volume

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.1); // 100ms beep
}
