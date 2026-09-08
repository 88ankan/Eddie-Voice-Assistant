import numpy as np
import tensorflow as tf

print("======================================")
print("        INT8 MODEL TEST")
print("======================================")

# --------------------------------------
# LOAD TEST DATA
# --------------------------------------

X_test = np.load("X_test.npy")
y_test = np.load("y_test.npy")

mean = np.load("normalization_mean.npy")
std = np.load("normalization_std.npy")

# Same normalization as training
X_test = (X_test - mean) / (std + 1e-8)

# Add channel
X_test = X_test[..., np.newaxis].astype(np.float32)

print()
print("Test data:", X_test.shape)

# --------------------------------------
# LOAD INT8 MODEL
# --------------------------------------

interpreter = tf.lite.Interpreter(
    model_path="wake_up_eddie_int8.tflite"
)

interpreter.allocate_tensors()

input_details = interpreter.get_input_details()
output_details = interpreter.get_output_details()

input_index = input_details[0]["index"]
output_index = output_details[0]["index"]

input_scale, input_zero_point = input_details[0]["quantization"]
output_scale, output_zero_point = output_details[0]["quantization"]

print()
print("Input type :", input_details[0]["dtype"])
print("Output type:", output_details[0]["dtype"])

print()
print("Input scale:", input_scale)
print("Input zero point:", input_zero_point)

print("Output scale:", output_scale)
print("Output zero point:", output_zero_point)

# --------------------------------------
# RUN INT8 INFERENCE
# --------------------------------------

probabilities = []

for sample in X_test:

    sample = sample[np.newaxis, ...]

    # Float → INT8
    quantized_input = (
        sample / input_scale + input_zero_point
    ).round().astype(np.int8)

    interpreter.set_tensor(
        input_index,
        quantized_input
    )

    interpreter.invoke()

    # Get INT8 output
    quantized_output = interpreter.get_tensor(
        output_index
    )

    # INT8 → float
    probability = (
        quantized_output.astype(np.float32)
        - output_zero_point
    ) * output_scale

    probabilities.append(float(probability[0][0]))

probabilities = np.array(probabilities)

# --------------------------------------
# CLASSIFICATION
# --------------------------------------

predictions = (probabilities >= 0.5).astype(int)

# --------------------------------------
# CONFUSION MATRIX
# --------------------------------------

TP = np.sum((y_test == 1) & (predictions == 1))
FN = np.sum((y_test == 1) & (predictions == 0))
TN = np.sum((y_test == 0) & (predictions == 0))
FP = np.sum((y_test == 0) & (predictions == 1))

accuracy = np.mean(predictions == y_test)

print()
print("======================================")
print("             RESULTS")
print("======================================")

print()
print("Accuracy        :", accuracy * 100, "%")
print("True Positives  :", TP)
print("False Negatives :", FN)
print("True Negatives  :", TN)
print("False Positives :", FP)

if (TP + FN) > 0:
    recall = TP / (TP + FN)
    print("Keyword detection :", recall * 100, "%")

if (TN + FP) > 0:
    rejection = TN / (TN + FP)
    print("Negative rejection :", rejection * 100, "%")

print()
print("======================================")
print("        INT8 TEST COMPLETE")
print("======================================")