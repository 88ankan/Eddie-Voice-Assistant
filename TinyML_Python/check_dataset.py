import os
import numpy as np

DATASET_PATH = "dataset"

FOLDERS = [
    "wake_up_eddie",
    "unknown",
    "silence"
]

EXPECTED_SHAPE = (40, 148)

print("======================================")
print("          DATASET CHECKER")
print("======================================")
print()

total_samples = 0
all_good = True

for folder in FOLDERS:

    folder_path = os.path.join(DATASET_PATH, folder)

    print("--------------------------------------")
    print("Folder:", folder)
    print("--------------------------------------")

    if not os.path.exists(folder_path):
        print("ERROR: Folder does not exist!")
        print()
        all_good = False
        continue

    files = [
        f for f in os.listdir(folder_path)
        if f.endswith(".npy")
    ]

    print("Samples:", len(files))

    if len(files) == 0:
        print("WARNING: No samples found!")
        print()
        continue

    good = 0
    bad = 0

    for file in sorted(files):

        filepath = os.path.join(folder_path, file)

        try:
            data = np.load(filepath)

            if data.shape == EXPECTED_SHAPE:
                good += 1
            else:
                bad += 1
                print(
                    "BAD SHAPE:",
                    file,
                    "->",
                    data.shape,
                    "Expected:",
                    EXPECTED_SHAPE
                )

        except Exception as e:
            bad += 1
            print("ERROR:", file, "->", e)

    print("Correct:", good)
    print("Incorrect:", bad)

    if bad > 0:
        all_good = False

    total_samples += len(files)

    print()


print("======================================")
print("             SUMMARY")
print("======================================")
print()

print("Total samples:", total_samples)
print("Expected shape:", EXPECTED_SHAPE)
print()

for folder in FOLDERS:

    folder_path = os.path.join(DATASET_PATH, folder)

    if os.path.exists(folder_path):
        files = [
            f for f in os.listdir(folder_path)
            if f.endswith(".npy")
        ]

        print(f"{folder:20} : {len(files)} samples")

print()

if all_good:
    print("✅ DATASET STRUCTURE IS GOOD")
else:
    print("⚠️ DATASET HAS PROBLEMS")

print()
print("======================================")