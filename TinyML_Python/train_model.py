import numpy as np
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

print("======================================")
print("          TINY CNN TRAINING")
print("======================================")

# Load dataset
X_train = np.load("X_train.npy")
y_train = np.load("y_train.npy")

X_val = np.load("X_val.npy")
y_val = np.load("y_val.npy")

X_test = np.load("X_test.npy")
y_test = np.load("y_test.npy")

print()
print("Training data   :", X_train.shape)
print("Validation data :", X_val.shape)
print("Test data       :", X_test.shape)

# --------------------------------------
# NORMALIZATION
# --------------------------------------

mean = np.mean(X_train)
std = np.std(X_train)

# Print these values so ESP32 can use
# exactly the same normalization.
print()
print("======================================")
print("       NORMALIZATION VALUES")
print("======================================")
print("Mean :", mean)
print("Std  :", std)

X_train = (X_train - mean) / (std + 1e-8)
X_val = (X_val - mean) / (std + 1e-8)
X_test = (X_test - mean) / (std + 1e-8)

# CNN expects: samples, height, width, channels
X_train = X_train[..., np.newaxis]
X_val = X_val[..., np.newaxis]
X_test = X_test[..., np.newaxis]

print()
print("Input shape:", X_train.shape)

# --------------------------------------
# TINY CNN
# --------------------------------------

model = keras.Sequential([
    layers.Input(shape=(40, 148, 1)),

    layers.Conv2D(
        8,
        (3, 3),
        activation="relu",
        padding="same"
    ),

    layers.MaxPooling2D((2, 2)),

    layers.Conv2D(
        16,
        (3, 3),
        activation="relu",
        padding="same"
    ),

    layers.MaxPooling2D((2, 2)),

    layers.Flatten(),

    layers.Dense(16, activation="relu"),

    layers.Dense(1, activation="sigmoid")
])

model.summary()

# --------------------------------------
# CLASS WEIGHTS
# --------------------------------------

keyword_count = np.sum(y_train == 1)
not_keyword_count = np.sum(y_train == 0)

class_weight = {
    0: 1.0,
    1: not_keyword_count / keyword_count
}

print()
print("Class weights:", class_weight)

# --------------------------------------
# COMPILE
# --------------------------------------

model.compile(
    optimizer="adam",
    loss="binary_crossentropy",
    metrics=["accuracy"]
)

# --------------------------------------
# EARLY STOPPING
# --------------------------------------

early_stop = keras.callbacks.EarlyStopping(
    monitor="val_loss",
    patience=5,
    restore_best_weights=True
)

# --------------------------------------
# TRAIN
# --------------------------------------

print()
print("======================================")
print("             TRAINING")
print("======================================")
print()

history = model.fit(
    X_train,
    y_train,
    validation_data=(X_val, y_val),
    epochs=30,
    batch_size=16,
    class_weight=class_weight,
    callbacks=[early_stop],
    verbose=1
)

# --------------------------------------
# TEST
# --------------------------------------

print()
print("======================================")
print("          TESTING MODEL")
print("======================================")

test_loss, test_accuracy = model.evaluate(
    X_test,
    y_test,
    verbose=0
)

print()
print("Test loss     :", test_loss)
print("Test accuracy :", test_accuracy)

# --------------------------------------
# SAVE MODEL
# --------------------------------------

model.save("wake_up_eddie_model.keras")

# Save normalization values
np.save("normalization_mean.npy", np.array(mean))
np.save("normalization_std.npy", np.array(std))

print()
print("======================================")
print("          TRAINING COMPLETE")
print("======================================")

print()
print("Model saved:")
print("wake_up_eddie_model.keras")

print()
print("Normalization saved:")
print("normalization_mean.npy")
print("normalization_std.npy")

print()
print("======================================")
print("       COPY THESE TO ESP32")
print("======================================")
print("NORMALIZATION_MEAN =", mean)
print("NORMALIZATION_STD  =", std)
print("======================================")