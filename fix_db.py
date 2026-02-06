import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/face_search")

def migrate():
    engine = create_engine(DATABASE_URL)
    with engine.connect() as conn:
        print("Dropping existing table to upgrade to 512 dimensions...")
        conn.execute(text("DROP TABLE IF EXISTS face_embeddings;"))
        conn.commit()
    print("Table dropped successfully. Now restart uvicorn to recreate it.")

if __name__ == "__main__":
    migrate()
