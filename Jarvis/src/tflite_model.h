#ifndef TFLITE_MODEL_H
#define TFLITE_MODEL_H

#include "tensorflow/lite/micro/micro_interpreter.h"
#include <Arduino.h>

bool setupTFLite();

TfLiteTensor *getModelInput();

TfLiteTensor *getModelOutput();

bool runModel();

#endif