import pandas as p
import numpy as np
import tensorflow as tf

print("======================================")
print("          MODEL EVALUATION")
print("======================================")

# Load test data
X_test = np.load("X_test.npy")
y_test = np.load("y_test.npy")

# Load normalization values
mean = np.load("normalization_mean.npy")
std = np.load("normalization_std.npy")

# Normalize
X_test = (X_test - mean) / (std + 1e-8)

# Add CNN channel
X_test = X_test[..., np.newaxis]

# Load trained model
model = tf.keras.models.load_model("wake_up_eddie_model.keras")

# Predictions
probabilities = model.predict(X_test, verbose=0).flatten()

predictions = (probabilities >= 0.5).astype(int)

# --------------------------------------
# CONFUSION MATRIX
# --------------------------------------

TP = np.sum((y_test == 1) & (predictions == 1))
FN = np.sum((y_test == 1) & (predictions == 0))
TN = np.sum((y_test == 0) & (predictions == 0))
FP = np.sum((y_test == 0) & (predictions == 1))

print()
print("======================================")
print("        CONFUSION MATRIX")
print("======================================")

print()
print("                 Predicted")
print("               NOT     KEYWORD")
print("Actual")
print("NOT_KEYWORD    ", TN, "       ", FP)
print("KEYWORD        ", FN, "       ", TP)

print()
print("======================================")
print("             RESULTS")
print("======================================")

print()
print("True Positives  :", TP)
print("False Negatives :", FN)
print("True Negatives  :", TN)
print("False Positives :", FP)

# --------------------------------------
# RATES
# --------------------------------------

keyword_total = TP + FN
negative_total = TN + FP

if keyword_total > 0:
    recall = TP / keyword_total
else:
    recall = 0

if negative_total > 0:
    specificity = TN / negative_total
else:
    specificity = 0

print()
print("Keyword detection rate :", recall * 100, "%")
print("Negative rejection rate:", specificity * 100, "%")

# --------------------------------------
# INDIVIDUAL PREDICTIONS
# --------------------------------------

print()
print("======================================")
print("       INDIVIDUAL PREDICTIONS")
print("======================================")

for i in range(len(y_test)):

    actual = "KEYWORD" if y_test[i] == 1 else "NOT_KEYWORD"
    predicted = "KEYWORD" if predictions[i] == 1 else "NOT_KEYWORD"

    status = "CORRECT" if y_test[i] == predictions[i] else "WRONG"

    print(
        f"{i + 1:02d}: "
        f"Actual={actual:11s} "
        f"Predicted={predicted:11s} "
        f"Confidence={probabilities[i]:.3f} "
        f"{status}"
    )

print()
print("======================================")
print("          EVALUATION COMPLETE")
print("======================================")