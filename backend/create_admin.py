"""Create the admin account (run once):  python create_admin.py"""
import getpass
import os

from dotenv import load_dotenv
from supabase import create_client
from werkzeug.security import generate_password_hash

load_dotenv()
sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

user_id = input("Admin ID (e.g. admin): ").strip()
name = input("Admin name: ").strip()
email = input("Admin email: ").strip().lower()
password = getpass.getpass("Admin password (min 8 chars): ")
assert len(password) >= 8, "Password too short"

sb.table("users").upsert({
    "user_id": user_id, "name": name, "email": email,
    "password_hash": generate_password_hash(password),
    "user_type": "Admin",
}).execute()
print("Admin created. Login with this ID + password.")
