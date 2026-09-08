import numpy as np
import tensorflow as tf

print("======================================")
print("       INT8 MODEL CONVERSION")
print("======================================")

# Load trained Keras model
model = tf.keras.models.load_model("wake_up_eddie_model.keras")

print()
print("Keras model loaded.")

# Load training data for INT8 calibration
X_train = np.load("X_train.npy")

# Load normalization values
mean = np.load("normalization_mean.npy")
std = np.load("normalization_std.npy")

# Apply the SAME normalization used during training
X_train = (X_train - mean) / (std + 1e-8)

# Add CNN channel
X_train = X_train[..., np.newaxis].astype(np.float32)


# Representative dataset
def representative_dataset():
    for i in range(min(100, len(X_train))):
        yield [X_train[i:i+1]]


# Create converter
converter = tf.lite.TFLiteConverter.from_keras_model(model)

# Enable optimization
converter.optimizations = [tf.lite.Optimize.DEFAULT]

# Full INT8
converter.representative_dataset = representative_dataset

converter.target_spec.supported_ops = [
    tf.lite.OpsSet.TFLITE_BUILTINS_INT8
]

converter.inference_input_type = tf.int8
converter.inference_output_type = tf.int8

print()
print("Converting to FULL INT8...")

tflite_model = converter.convert()

# Save model
output_file = "wake_up_eddie_int8.tflite"

with open(output_file, "wb") as f:
    f.write(tflite_model)

print()
print("======================================")
print("       CONVERSION COMPLETE")
print("======================================")

print()
print("Saved:", output_file)

print()
print("Model size:", len(tflite_model), "bytes")
print("Model size:", round(len(tflite_model) / 1024, 2), "KB")