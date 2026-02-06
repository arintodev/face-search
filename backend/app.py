import os
import uuid
import numpy as np
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import text
from deepface import DeepFace
from dotenv import load_dotenv

from .database import init_db, get_db, FaceEmbedding

load_dotenv()

app = FastAPI(title="Face Search Gallery (Local WSL Postgres)")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# Mount uploads directory to serve images
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

@app.get("/")
async def root():
    return {"message": "Face Search API is running. Use /gallery to view photos."}

@app.on_event("startup")
def on_startup():
    try:
        init_db()
        print("Database initialized successfully on WSL Postgres")
    except Exception as e:
        print(f"Error initializing database: {e}")

def extract_face_embeddings(image_path):
    """
    Extract ALL face embeddings from an image.
    """
    try:
        results = DeepFace.represent(
            img_path=image_path, 
            model_name="Facenet512",
            enforce_detection=True,
            detector_backend="mtcnn"
        )
        # Return list of all embeddings found
        return [res["embedding"] for res in results] if results else []
    except Exception as e:
        print(f"Extraction error: {e}")
        return []

@app.post("/upload")
async def upload_image(file: UploadFile = File(...), db: Session = Depends(get_db)):
    file_ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{file_ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    
    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)
    
    embeddings = extract_face_embeddings(filepath)
    
    if not embeddings:
        os.remove(filepath)
        raise HTTPException(status_code=400, detail="No faces detected in the image.")
    
    # Save a record for EACH face found in the same image
    for emb in embeddings:
        face_record = FaceEmbedding(
            filename=filename,
            filepath=f"/uploads/{filename}",
            embedding=emb
        )
        db.add(face_record)
    
    db.commit()
    
    return {
        "message": f"Image indexed. Found {len(embeddings)} face(s).", 
        "url": f"/uploads/{filename}",
        "faces_count": len(embeddings)
    }

@app.post("/search")
async def search_face(file: UploadFile = File(...), db: Session = Depends(get_db)):
    temp_filename = f"search_{uuid.uuid4()}.jpg"
    temp_path = os.path.join(UPLOAD_DIR, temp_filename)
    
    content = await file.read()
    with open(temp_path, "wb") as f:
        f.write(content)
    
    search_embeddings = extract_face_embeddings(temp_path)
    if os.path.exists(temp_path):
        os.remove(temp_path)
        
    if not search_embeddings:
        raise HTTPException(status_code=400, detail="No face detected in search image.")
    
    # Use the first face detected in the search/selfie image
    primary_search_emb = search_embeddings[0]
    
    # Direct SQL for vector similarity search
    query = text("""
        SELECT DISTINCT filename, filepath, 1 - (embedding <=> :embedding) as similarity
        FROM face_embeddings
        WHERE 1 - (embedding <=> :embedding) > 0.4
        ORDER BY similarity DESC
        LIMIT 10
    """)
    
    results = db.execute(query, {"embedding": str(primary_search_emb)}).fetchall()
    
    output = []
    for row in results:
        output.append({
            "filename": row.filename,
            "url": row.filepath,
            "similarity": float(row.similarity)
        })
            
    return {"results": output}

@app.get("/gallery")
async def get_gallery(db: Session = Depends(get_db)):
    # Get unique images only for the gallery view
    query = text("SELECT DISTINCT ON (filename) filename, filepath FROM face_embeddings")
    results = db.execute(query).fetchall()
    return [{"filename": r.filename, "url": r.filepath} for r in results]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
