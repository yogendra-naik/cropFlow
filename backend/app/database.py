
from pathlib import Path
import os

from dotenv import load_dotenv
from supabase import create_client

# Get the backend directory path
BASE_DIR = Path(__file__).resolve().parent.parent

# Locate the .env file
ENV_FILE = BASE_DIR / ".env"

# Load environment variables from backend/.env
load_dotenv(ENV_FILE, override=True)

# Read Supabase credentials
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Validate credentials
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is missing from backend/.env")

if not SUPABASE_KEY:
    raise RuntimeError("SUPABASE_KEY is missing from backend/.env")

# Create Supabase client
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

print("Supabase client initialized successfully!")
