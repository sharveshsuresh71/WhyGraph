from pathlib import Path
import relate

# Resolve the database path from this Python file.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATABASE_PATH = PROJECT_ROOT / "data" / "whygraph.rl"

print("Opening WhyGraph database...")

with relate.connect(str(DATABASE_PATH)) as conn:
    result = conn.execute(
        "RETURN 'WhyGraph database connected successfully!' AS message"
    ).single()

    print(result["message"])

print("Database exists:", DATABASE_PATH.exists())
print("Database location:", DATABASE_PATH)
print("Relate version:", relate.__version__)
print("SUCCESS: Local graph database is ready.")