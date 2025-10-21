// Pins
const int SPEAK_BUTTON = A7;
const int SPEAK_LED = A6;

// State variables
bool lastButtonState = HIGH;
unsigned long lastDebounceTime = 0;
const unsigned long debounceDelay = 50;
bool lastReading = false;

int count = 0;

bool LEDState = LOW;
bool state = false;
bool actualState = LOW;

#define LED_NUM 20  // total LEDs (0–13 + A0–A5)

struct Key {
  String character;
  int ledPin;
};

int ledPins[LED_NUM] = {
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
  A0, A1, A2, A3, A4, A5
};

Key alphabets[] = {
  { "A", A5 },
  { "B", A4 },
  { "C", A3 },
  { "D", A2 },
  { "E", A1 },
  { "F", A0 },
  { "H", 13 },
  { "I", 12 },
  { "K", 11 },
  { "L", 10 },
  { "M", 9 },
  { "N", 8 },
  { "O", 7 },
  { "P", 6 }, 
  { "R", 5 },
  { "S", 4 },
  { "T", 3 },
  { "U", 2 },
  { "W", 1 },
  { "Y", 0 },
};

String currChar;
String lastChar = "";
int lastLedPin = -1;

unsigned long interval = 15;  // blink frequency
unsigned long startTimer = 0;

void setup() {
  for (int i = 0; i < LED_NUM; i++) {
    pinMode(ledPins[i], OUTPUT);
  }

  pinMode(SPEAK_BUTTON, INPUT_PULLUP); // Button active LOW
  pinMode(SPEAK_LED, OUTPUT);
}

void loop() {
  int reading = digitalRead(SPEAK_BUTTON);
  if (reading != lastReading) {
    lastReading = reading;
    count++;
    // Serial.print("count ->");
    // Serial.println(count);
    if (count % 2 == 0) {
      state = !state;

      // Serial.println(state ? "RECORD" : "STOP");
      if (state) Serial.println("RECORD"); // only print if it's HIGH, then it will send the RECORD signal to web app to trigger listening
      LEDState = state;
    }

    digitalWrite(SPEAK_LED, LEDState);
  } 

  // Handle serial input
  if (Serial.available() > 0) {
    String incoming = Serial.readStringUntil('\n');
    if (incoming == "STOP") {
      digitalWrite(SPEAK_LED, LOW);  
      turnOnAll();     
    }

    incoming.trim();
    currChar = incoming;

    if (currChar != lastChar) {
      Serial.print("Got new char: ");
      Serial.println(currChar);

      // Keep previous LED ON permanently when switching
      if (lastLedPin != -1) {
        digitalWrite(lastLedPin, HIGH);
      }

      // Update the new LED pin
      lastLedPin = getPinForChar(currChar);
      lastChar = currChar;
    }
  }

  unsigned long elapsed = millis() - startTimer;
  if (elapsed >= interval) {
    startTimer = millis();
  }

  // Blink only the current LED
  for (int i = 0; i < LED_NUM; i++) {
    int ledPin = ledPins[i];
    if (ledPin == lastLedPin) {
      digitalWrite(ledPin, HIGH);
    } else {
      digitalWrite(ledPin, LOW);
    }
  }
}

void turnOnAll() {
  for (int i = 0; i < LED_NUM; i++) {
    digitalWrite(ledPins[i], HIGH);
  }
}

int getPinForChar(String ch) {
  ch.trim();
  ch.toUpperCase();

  if (ch == "STOP")return -1;

  for (int j = 0; j < sizeof(alphabets) / sizeof(alphabets[0]); j++) {
    if (ch == alphabets[j].character) {
      return alphabets[j].ledPin;
    }
  }

  return -1;
}

