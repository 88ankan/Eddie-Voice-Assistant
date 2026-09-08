import os
import numpy as np

DATASET_PATH = "dataset"

folders = {
    "wake_up_eddie": 1,   # KEYWORD
    "unknown": 0,         # NOT_KEYWORD
    "silence": 0          # NOT_KEYWORD
}

X = []
y = []

print("======================================")
print("       LOADING DATASET")
print("======================================")
print()

for folder, label in folders.items():

    folder_path = os.path.join(DATASET_PATH, folder)

    files = [
        f for f in os.listdir(folder_path)
        if f.endswith(".npy")
    ]

    print(f"{folder}: {len(files)} samples")

    for file in sorted(files):

        filepath = os.path.join(folder_path, file)

        data = np.load(filepath)

        if data.shape != (40, 148):
            print("ERROR:", file, "has shape", data.shape)
            continue

        X.append(data)
        y.append(label)

X = np.array(X, dtype=np.float32)
y = np.array(y, dtype=np.int32)

print()
print("======================================")
print("             RESULT")
print("======================================")
print()

print("X shape:", X.shape)
print("y shape:", y.shape)

print()
print("KEYWORD samples:", np.sum(y == 1))
print("NOT_KEYWORD samples:", np.sum(y == 0))

print()

if len(X) == 250:
    print("✅ ALL 250 SAMPLES LOADED SUCCESSFULLY")
else:
    print("⚠️ Expected 250 samples, but found", len(X))