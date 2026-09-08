#include "tflite_model.h"

#include <Chirale_TensorFlowLite.h>

#include "model_data.h"

#include "tensorflow/lite/micro/micro_mutable_op_resolver.h"
#include "tensorflow/lite/schema/schema_generated.h"

// ============================================================
// TFLITE OBJECTS
// ============================================================

const tflite::Model *model = nullptr;

tflite::MicroInterpreter *interpreter = nullptr;

TfLiteTensor *modelInput = nullptr;

TfLiteTensor *modelOutput = nullptr;

// ============================================================
// TENSOR ARENA
// ============================================================

constexpr int TENSOR_ARENA_SIZE = 64 * 1024;

alignas(16) uint8_t tensorArena[TENSOR_ARENA_SIZE];

// ============================================================
// SETUP TFLITE
// ============================================================

bool setupTFLite() {
  Serial.println();
  Serial.println("==============================");
  Serial.println(" INITIALIZING TFLITE MICRO");
  Serial.println("==============================");

  // --------------------------------------------------------
  // Load model
  // --------------------------------------------------------

  model = tflite::GetModel(wake_up_eddie_model);

  if (model == nullptr) {
    Serial.println("ERROR: Model is NULL!");

    return false;
  }

  // --------------------------------------------------------
  // Check schema
  // --------------------------------------------------------

  Serial.print("Model schema version: ");

  Serial.println(model->version());

  if (model->version() != TFLITE_SCHEMA_VERSION) {
    Serial.println("ERROR: Model schema version mismatch!");

    return false;
  }

  // --------------------------------------------------------
  // Operation resolver
  // --------------------------------------------------------

  static tflite::MicroMutableOpResolver<8> resolver;

  resolver.AddConv2D();

  resolver.AddMaxPool2D();

  resolver.AddReshape();

  resolver.AddFullyConnected();

  resolver.AddLogistic();

  resolver.AddShape();

  resolver.AddStridedSlice();

  resolver.AddPack();

  // --------------------------------------------------------
  // Interpreter
  // --------------------------------------------------------

  static tflite::MicroInterpreter staticInterpreter(
      model, resolver, tensorArena, TENSOR_ARENA_SIZE);

  interpreter = &staticInterpreter;

  // --------------------------------------------------------
  // Allocate tensors
  // --------------------------------------------------------

  Serial.println("Allocating tensors...");

  TfLiteStatus status = interpreter->AllocateTensors();

  if (status != kTfLiteOk) {
    Serial.println("ERROR: AllocateTensors() FAILED!");

    return false;
  }

  // --------------------------------------------------------
  // Get input/output tensors
  // --------------------------------------------------------

  modelInput = interpreter->input(0);

  modelOutput = interpreter->output(0);

  if (modelInput == nullptr) {
    Serial.println("ERROR: Input tensor is NULL!");

    return false;
  }

  if (modelOutput == nullptr) {
    Serial.println("ERROR: Output tensor is NULL!");

    return false;
  }

  // --------------------------------------------------------
  // Print information
  // --------------------------------------------------------

  Serial.println("TFLite initialization SUCCESS!");

  Serial.print("Input type: ");

  Serial.println(modelInput->type);

  Serial.print("Input bytes: ");

  Serial.println(modelInput->bytes);

  Serial.print("Output type: ");

  Serial.println(modelOutput->type);

  Serial.print("Output bytes: ");

  Serial.println(modelOutput->bytes);

  // --------------------------------------------------------
  // Print quantization information
  // --------------------------------------------------------

  Serial.print("Input scale: ");

  Serial.println(modelInput->params.scale, 8);

  Serial.print("Input zero point: ");

  Serial.println(modelInput->params.zero_point);

  Serial.print("Output scale: ");

  Serial.println(modelOutput->params.scale, 8);

  Serial.print("Output zero point: ");

  Serial.println(modelOutput->params.zero_point);

  return true;
}

// ============================================================
// GET MODEL INPUT
// ============================================================

TfLiteTensor *getModelInput() { return modelInput; }

// ============================================================
// GET MODEL OUTPUT
// ============================================================

TfLiteTensor *getModelOutput() { return modelOutput; }

// ============================================================
// RUN MODEL
// ============================================================

bool runModel() {
  if (interpreter == nullptr) {
    Serial.println("ERROR: Interpreter is NULL!");

    return false;
  }

  Serial.println("Running model...");

  TfLiteStatus status = interpreter->Invoke();

  if (status != kTfLiteOk) {
    Serial.println("ERROR: Model Invoke() FAILED!");

    return false;
  }

  Serial.println("Model inference SUCCESS!");

  return true;
}