import numpy as np
import matplotlib.pyplot as plt

# Create fake spectrogram data
# 40 Mel bands × 48 time frames
spectrogram = np.random.rand(40, 48)

# Display it
plt.figure(figsize=(10, 5))

plt.imshow(
    spectrogram,
    aspect="auto",
    origin="lower"
)

plt.xlabel("Time Frames")
plt.ylabel("Mel Frequency Bands")
plt.title("TinyML Log-Mel Spectrogram")

plt.colorbar(label="Log-Mel Energy")

plt.show()