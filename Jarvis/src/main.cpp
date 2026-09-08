#include <Arduino.h>
#include <arduinoFFT.h>
#include <driver/i2s.h>
#include <math.h>
#include <string.h>

#include "tflite_model.h"

// ============================================================
// I2S / MICROPHONE
// ============================================================

#define I2S_WS 15
#define I2S_SCK 14
#define I2S_SD 32
#define I2S_PORT I2S_NUM_0

#define SAMPLE_RATE 16000

// ============================================================
// DSP PARAMETERS
// ============================================================

#define FFT_SIZE 512
#define WINDOW_SIZE 400
#define HOP_SIZE 160

#define MEL_FILTERS 40

#define FMIN 20.0f
#define FMAX 8000.0f

// Model input = 40 x 148
#define MODEL_FRAMES 148

// ============================================================
// NORMALIZATION
// Actual values from train_model.py
// ============================================================

const float NORMALIZATION_MEAN = 18.504757f;
const float NORMALIZATION_STD = 2.71575f;

// ============================================================
// TFLM VARIABLES
// Defined inside tflite_model.cpp
// ============================================================

extern TfLiteTensor *modelInput;
extern TfLiteTensor *modelOutput;

// ============================================================
// SMALL AUDIO BUFFERS
// ============================================================

int16_t frameBuffer[WINDOW_SIZE];

int32_t i2sBuffer[256];

// ============================================================
// FFT BUFFERS
// ============================================================

float vReal[FFT_SIZE];
float vImag[FFT_SIZE];

ArduinoFFT<float> FFT(vReal, vImag, FFT_SIZE, SAMPLE_RATE);

// ============================================================
// MEL FILTER BANK
// ============================================================

int melBin[MEL_FILTERS + 2];

// ============================================================
// FREQUENCY / MEL FUNCTIONS
// ============================================================

float hzToMel(float hz) { return 2595.0f * log10f(1.0f + hz / 700.0f); }

float melToHz(float mel) {
  return 700.0f * (powf(10.0f, mel / 2595.0f) - 1.0f);
}

// ============================================================
// I2S SETUP
// ============================================================

void setupI2S() {
  i2s_config_t config = {};

  config.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);

  config.sample_rate = SAMPLE_RATE;

  config.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;

  config.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;

  config.communication_format = I2S_COMM_FORMAT_STAND_I2S;

  config.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;

  config.dma_buf_count = 8;

  config.dma_buf_len = 64;

  config.use_apll = false;

  config.tx_desc_auto_clear = false;

  config.fixed_mclk = 0;

  i2s_pin_config_t pins = {};

  pins.bck_io_num = I2S_SCK;

  pins.ws_io_num = I2S_WS;

  pins.data_out_num = I2S_PIN_NO_CHANGE;

  pins.data_in_num = I2S_SD;

  pins.mck_io_num = I2S_PIN_NO_CHANGE;

  Serial.println("Installing I2S...");

  esp_err_t result = i2s_driver_install(I2S_PORT, &config, 0, NULL);

  if (result != ESP_OK) {
    Serial.printf("I2S install ERROR: %d\n", result);

    while (1) {
      delay(1000);
    }
  }

  result = i2s_set_pin(I2S_PORT, &pins);

  if (result != ESP_OK) {
    Serial.printf("I2S pin ERROR: %d\n", result);

    while (1) {
      delay(1000);
    }
  }

  i2s_zero_dma_buffer(I2S_PORT);

  Serial.println("I2S OK!");
}

// ============================================================
// READ MONO PCM SAMPLES
// ============================================================

void readMonoSamples(int16_t *destination, int samplesNeeded) {
  int samplesWritten = 0;

  while (samplesWritten < samplesNeeded) {
    size_t bytesRead = 0;

    int remaining = samplesNeeded - samplesWritten;

    int maxStereoValues = sizeof(i2sBuffer) / sizeof(int32_t);

    int valuesToRead = remaining * 2;

    if (valuesToRead > maxStereoValues) {
      valuesToRead = maxStereoValues;
    }

    i2s_read(I2S_PORT, i2sBuffer, valuesToRead * sizeof(int32_t), &bytesRead,
             portMAX_DELAY);

    int valuesRead = bytesRead / sizeof(int32_t);

    // LEFT slot = index 0
    // RIGHT slot = index 1
    // L/R is connected to GND.

    for (int i = 0; i + 1 < valuesRead && samplesWritten < samplesNeeded;
         i += 2) {
      int32_t rawSample = i2sBuffer[i];

      // Working PCM conversion
      int16_t pcm = (int16_t)(rawSample >> 14);

      destination[samplesWritten] = pcm;

      samplesWritten++;
    }
  }
}

// ============================================================
// CREATE MEL FILTER BANK
// ============================================================

void createMelFilterBank() {
  float melMin = hzToMel(FMIN);

  float melMax = hzToMel(FMAX);

  Serial.println();
  Serial.println("Creating Mel filter bank...");

  for (int i = 0; i < MEL_FILTERS + 2; i++) {
    float mel = melMin + (melMax - melMin) * ((float)i / (MEL_FILTERS + 1));

    float hz = melToHz(mel);

    int bin = (int)floorf(((FFT_SIZE + 1) * hz) / SAMPLE_RATE);

    if (bin < 0)
      bin = 0;

    if (bin > FFT_SIZE / 2)
      bin = FFT_SIZE / 2;

    melBin[i] = bin;
  }

  Serial.println("Mel filter bank OK.");
}

// ============================================================
// INT8 QUANTIZATION
// ============================================================

int8_t quantizeInput(float value) {
  if (modelInput == nullptr) {
    return 0;
  }

  float scale = modelInput->params.scale;

  int zeroPoint = modelInput->params.zero_point;

  if (scale == 0.0f) {
    return 0;
  }

  int quantized = (int)roundf(value / scale + zeroPoint);

  if (quantized > 127)
    quantized = 127;

  if (quantized < -128)
    quantized = -128;

  return (int8_t)quantized;
}

// ============================================================
// CALCULATE ONE LOG-MEL FRAME
// ============================================================

void calculateMelFrame(int frameNumber) {
  // --------------------------------------------------------
  // Clear FFT buffers
  // --------------------------------------------------------

  for (int i = 0; i < FFT_SIZE; i++) {
    vReal[i] = 0.0f;
    vImag[i] = 0.0f;
  }

  // --------------------------------------------------------
  // Copy 400 audio samples
  // --------------------------------------------------------

  for (int i = 0; i < WINDOW_SIZE; i++) {
    vReal[i] = (float)frameBuffer[i];

    vImag[i] = 0.0f;
  }

  // --------------------------------------------------------
  // Hann window
  // --------------------------------------------------------

  FFT.windowing(FFTWindow::Hann, FFTDirection::Forward);

  // --------------------------------------------------------
  // FFT
  // --------------------------------------------------------

  FFT.compute(FFTDirection::Forward);

  // --------------------------------------------------------
  // Magnitude
  // --------------------------------------------------------

  FFT.complexToMagnitude();

  // --------------------------------------------------------
  // Calculate Mel filters
  // --------------------------------------------------------

  for (int m = 0; m < MEL_FILTERS; m++) {
    int left = melBin[m];

    int center = melBin[m + 1];

    int right = melBin[m + 2];

    float energy = 0.0f;

    // ----------------------------------------------------
    // Rising part
    // ----------------------------------------------------

    if (center > left) {
      for (int k = left; k < center; k++) {
        float weight = (float)(k - left) / (float)(center - left);

        float magnitude = vReal[k];

        float power = magnitude * magnitude;

        energy += power * weight;
      }
    }

    // ----------------------------------------------------
    // Falling part
    // ----------------------------------------------------

    if (right > center) {
      for (int k = center; k < right; k++) {
        float weight = (float)(right - k) / (float)(right - center);

        float magnitude = vReal[k];

        float power = magnitude * magnitude;

        energy += power * weight;
      }
    }

    // ----------------------------------------------------
    // Log-Mel
    // ----------------------------------------------------

    float logMel = logf(energy + 1e-9f);

    // ----------------------------------------------------
    // SAME NORMALIZATION AS PYTHON
    // ----------------------------------------------------

    float normalized =
        (logMel - NORMALIZATION_MEAN) / (NORMALIZATION_STD + 1e-8f);

    // ----------------------------------------------------
    // Model input layout:
    //
    // [40][148][1]
    //
    // index = mel * 148 + frame
    // ----------------------------------------------------

    int index = m * MODEL_FRAMES + frameNumber;

    modelInput->data.int8[index] = quantizeInput(normalized);
  }
}

// ============================================================
// PROCESS 148 FRAMES
// ============================================================

void processAudio() {
  Serial.println();
  Serial.println("==============================");

  Serial.println(" STARTING STREAMING DSP TEST");

  Serial.println("==============================");

  if (modelInput == nullptr) {
    Serial.println("ERROR: Model input is NULL!");

    return;
  }

  Serial.print("Model input bytes: ");

  Serial.println(modelInput->bytes);

  Serial.print("Expected input bytes: ");

  Serial.println(MEL_FILTERS * MODEL_FRAMES);

  // --------------------------------------------------------
  // First 400 samples
  // --------------------------------------------------------

  Serial.println("Reading first audio frame...");

  readMonoSamples(frameBuffer, WINDOW_SIZE);

  // --------------------------------------------------------
  // Process 148 frames
  // --------------------------------------------------------

  for (int frame = 0; frame < MODEL_FRAMES; frame++) {
    calculateMelFrame(frame);

    // Move forward 160 samples
    // for next 10 ms frame.

    if (frame < MODEL_FRAMES - 1) {
      memmove(frameBuffer, frameBuffer + HOP_SIZE,
              (WINDOW_SIZE - HOP_SIZE) * sizeof(int16_t));

      readMonoSamples(frameBuffer + (WINDOW_SIZE - HOP_SIZE), HOP_SIZE);
    }

    if (frame == 0 || frame == 24 || frame == 48 || frame == 72 ||
        frame == 96 || frame == 120 || frame == 147) {
      Serial.print("Processed frame ");

      Serial.print(frame + 1);

      Serial.print("/");

      Serial.println(MODEL_FRAMES);
    }
  }

  // --------------------------------------------------------
  // Finished DSP
  // --------------------------------------------------------

  Serial.println();

  Serial.println("LOG-MEL -> INT8 INPUT COMPLETE!");

  // --------------------------------------------------------
  // Quantization information
  // --------------------------------------------------------

  Serial.print("Input scale: ");

  Serial.println(modelInput->params.scale, 8);

  Serial.print("Input zero point: ");

  Serial.println(modelInput->params.zero_point);

  // --------------------------------------------------------
  // First 20 INT8 values
  // --------------------------------------------------------

  Serial.println();

  Serial.println("First 20 INT8 input values:");

  for (int i = 0; i < 20; i++) {
    Serial.print(modelInput->data.int8[i]);

    Serial.print(" ");
  }

  Serial.println();

  // ========================================================
  // RUN TINY CNN
  // ========================================================

  Serial.println();

  Serial.println("==============================");

  Serial.println(" RUNNING TINY CNN");

  Serial.println("==============================");

  if (runModel()) {
    // ----------------------------------------------------
    // Read INT8 model output
    // ----------------------------------------------------

    int8_t rawOutput = modelOutput->data.int8[0];

    // ----------------------------------------------------
    // Convert INT8 output back to
    // floating-point probability
    // ----------------------------------------------------

    float probability = (rawOutput - modelOutput->params.zero_point) *
                        modelOutput->params.scale;

    // ----------------------------------------------------
    // Print results
    // ----------------------------------------------------

    Serial.print("Raw output: ");

    Serial.println(rawOutput);

    Serial.print("Wake-up probability: ");

    Serial.println(probability, 4);

    // ----------------------------------------------------
    // Decision
    // ----------------------------------------------------

    if (probability >= 0.5f) {
      Serial.println();

      Serial.println("RESULT: WAKE UP EDDIE!");
    } else {
      Serial.println();

      Serial.println("RESULT: NOT KEYWORD");
    }
  } else {
    Serial.println("CNN inference failed.");
  }

  // ========================================================
  // END
  // ========================================================

  Serial.println();

  Serial.println("==============================");

  Serial.println(" CNN INFERENCE COMPLETE");

  Serial.println("==============================");
}

// ============================================================
// SETUP
// ============================================================

void setup() {
  Serial.begin(115200);

  delay(1500);

  Serial.println();

  Serial.println("==============================");

  Serial.println(" JARVIS KWS SYSTEM");

  Serial.println("==============================");

  // --------------------------------------------------------
  // I2S
  // --------------------------------------------------------

  setupI2S();

  delay(500);

  // --------------------------------------------------------
  // Mel filter bank
  // --------------------------------------------------------

  createMelFilterBank();

  // --------------------------------------------------------
  // TensorFlow Lite
  // --------------------------------------------------------

  if (!setupTFLite()) {
    Serial.println("TFLite setup FAILED!");

    while (1) {
      delay(1000);
    }
  }

  // --------------------------------------------------------
  // Get tensors
  // --------------------------------------------------------

  modelInput = getModelInput();

  modelOutput = getModelOutput();

  if (modelInput == nullptr) {
    Serial.println("ERROR: modelInput is NULL!");

    while (1) {
      delay(1000);
    }
  }

  if (modelOutput == nullptr) {
    Serial.println("ERROR: modelOutput is NULL!");

    while (1) {
      delay(1000);
    }
  }

  Serial.println();

  Serial.println("SYSTEM READY.");

  Serial.println("Press R in Serial Monitor.");
}

// ============================================================
// LOOP
// ============================================================

void loop() {
  if (Serial.available()) {
    char command = Serial.read();

    if (command == 'R' || command == 'r') {
      processAudio();

      Serial.println();

      Serial.println("Press R to run again.");
    }
  }

  delay(10);
}