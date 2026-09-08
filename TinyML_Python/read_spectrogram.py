import serial
import numpy as np
import os
import time

# =====================================================
# SETTINGS
# =====================================================

PORT = "COM5"
BAUD_RATE = 115200

DATASET_PATH = "dataset/silence"

# Number of samples to collect
NUM_SAMPLES = 100

os.makedirs(DATASET_PATH, exist_ok=True)

# =====================================================
# CONNECT TO ESP32
# =====================================================

ser = serial.Serial(PORT, BAUD_RATE, timeout=3)

# Give ESP32 time to reset
time.sleep(2)

print("Connected to ESP32 on COM5")
print()
print("======================================")
print("     UNKNOWN DATASET COLLECTOR")
print("======================================")
print()

# =====================================================
# FIND NEXT FILE NUMBER
# =====================================================

existing_files = [
    f for f in os.listdir(DATASET_PATH)
    if f.endswith(".npy")
]

if existing_files:
    numbers = []

    for file in existing_files:
        try:
            number = int(
                file.split("_")[-1].split(".")[0]
            )
            numbers.append(number)
        except:
            pass

    if numbers:
        next_number = max(numbers) + 1
    else:
        next_number = 1

else:
    next_number = 1

print("Existing samples:", len(existing_files))
print("Starting from sample:", next_number)
print()
print("We will collect", NUM_SAMPLES, "UNKNOWN samples.")
print()

# =====================================================
# COLLECT SAMPLES
# =====================================================

for sample_number in range(NUM_SAMPLES):

    print("--------------------------------------")
    print(
        "Sample",
        sample_number + 1,
        "of",
        NUM_SAMPLES
    )
    print("--------------------------------------")

    print()
    print("Get ready...")

    for i in range(3, 0, -1):
        print(i)
        time.sleep(1)

    print()
    print("SAY SOMETHING OTHER THAN WAKE UP EDDIE")
    print()

    # Tell ESP32 to record
    ser.write(b"R")

    spectrogram = None

    # =================================================
    # WAIT FOR ESP32 DATA
    # =================================================

    while True:

        line = ser.readline().decode(
            "utf-8",
            errors="ignore"
        ).strip()

        if line == "RECORDING_START":

            print("ESP32 started recording...")

        elif line.startswith(
            "Shape: 40 Mel bands x 148 time frames"
        ):

            print("Spectrogram detected!")

            # Skip separator
            ser.readline()

            # Skip header
            ser.readline()

            spectrogram = []

            # Read 40 Mel bands
            for _ in range(40):

                line = ser.readline().decode(
                    "utf-8",
                    errors="ignore"
                ).strip()

                values = line.split()

                # First value = Mel band number
                row = [
                    float(x)
                    for x in values[1:]
                ]

                spectrogram.append(row)

            spectrogram = np.array(
                spectrogram,
                dtype=np.float32
            )

            break

    # =================================================
    # CHECK SHAPE
    # =================================================

    print(
        "Received:",
        spectrogram.shape
    )

    if spectrogram.shape != (40, 148):

        print(
            "ERROR: Wrong spectrogram shape!"
        )

        print(
            "Expected: (40, 148)"
        )

        print(
            "Received:",
            spectrogram.shape
        )

        ser.close()
        break

    # =================================================
    # SAVE
    # =================================================

    filename = (
        f"unknown_{next_number:03d}.npy"
    )

    filepath = os.path.join(
        DATASET_PATH,
        filename
    )

    np.save(
        filepath,
        spectrogram
    )

    print(
        "Saved:",
        filepath
    )

    next_number += 1

    print()
    print("Sample complete!")
    print()

    # Small pause before next sample
    time.sleep(1)

# =====================================================
# FINISHED
# =====================================================

ser.close()

print()
print("======================================")
print("       DATA COLLECTION COMPLETE")
print("======================================")
print()
print("Folder:", DATASET_PATH)
print("Samples collected:", NUM_SAMPLES)