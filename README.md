# Face Search Gallery Demo (Local WSL Postgres)

A local web application for face searching in a photo gallery using DeepFace embeddings and PostgreSQL (pgvector) running on WSL.

## Prerequisites

1.  **Python 3.8+**
2.  **PostgreSQL** (on WSL) with the `pgvector` extension installed.
3.  **WSL (Windows Subsystem for Linux)**

## Setup Instructions

### 1. Database Setup (WSL)
Make sure your PostgreSQL is running on WSL and create the database:
```bash
# In your WSL terminal
psql -U postgres -c "CREATE DATABASE face_search;"
```

### 2. Environment Setup
Create and activate a virtual environment:

**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**Windows (CMD):**
```cmd
python -m venv venv
venv\Scripts\activate.bat
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configuration
Ensure your `.env` file matches your WSL Postgres credentials:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/face_search
DB_NAME=face_search
DB_USER=postgres
DB_PASS=yourpassword
DB_HOST=localhost
DB_PORT=5432
```

### 5. Running the Application

**Start Backend:**
```bash
uvicorn backend.app:app --reload
```
*The app will automatically create the necessary tables and enable the `vector` extension.*

**Open Frontend:**
Simply open `frontend/index.html` in your web browser.

## Features

-   **Gallery Upload**: Photos are indexed locally using DeepFace Facenet model.
-   **Face Search**: Find matching photos via webcam selfie or local file upload.
-   **Vector Search**: High-performance similarity search using WSL Postgres + `pgvector`.
-   **Privacy**: All data stays on your local machine.
