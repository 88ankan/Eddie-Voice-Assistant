from pathlib import Path

input_file = Path("wake_up_eddie_int8.tflite")

output_file = Path("model_data.cc")
header_file = Path("model_data.h")

# Read model
data = input_file.read_bytes()

print("======================================")
print("       TFLITE → C++ CONVERTER")
print("======================================")

print()
print("Input model:", input_file)
print("Model size :", len(data), "bytes")
print("Model size :", round(len(data) / 1024, 2), "KB")

# Create C++ array
with open(output_file, "w", encoding="utf-8") as f:

    f.write('#include "model_data.h"\n\n')

    f.write("const unsigned char wake_up_eddie_model[] = {\n")

    for i in range(0, len(data), 12):

        chunk = data[i:i + 12]

        values = ", ".join(
            f"0x{byte:02x}" for byte in chunk
        )

        f.write("    " + values + ",\n")

    f.write("};\n\n")

    f.write(
        "const unsigned int wake_up_eddie_model_len = "
        + str(len(data))
        + ";\n"
    )

# Create header
with open(header_file, "w", encoding="utf-8") as f:

    f.write("#ifndef MODEL_DATA_H\n")
    f.write("#define MODEL_DATA_H\n\n")

    f.write("extern const unsigned char wake_up_eddie_model[];\n")
    f.write("extern const unsigned int wake_up_eddie_model_len;\n\n")

    f.write("#endif\n")

print()
print("Created:")
print("  model_data.cc")
print("  model_data.h")

print()
print("======================================")
print("       CONVERSION COMPLETE")
print("======================================")