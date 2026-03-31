"""
X1WORLD — Country Seeder
Fetches countries and flag URLs from REST Countries API and inserts them into Supabase.
"""
import asyncio
import httpx
from backend.database.client import get_supabase
from backend.config import settings

API_URL = "https://restcountries.com/v3.1/all?fields=name,flags,region"

async def seed_countries():
    print("🌍 Fetching country data from REST Countries...")
    async with httpx.AsyncClient() as client:
        response = await client.get(API_URL)
        if response.status_code != 200:
            print(f"❌ Error fetching data: {response.status_code}")
            return
        
        data = response.json()
        print(f"✅ Found {len(data)} countries.")

    db = get_supabase()
    
    # 1. Clean existing data (opcional, cuidado em produção)
    # db.table("countries").delete().neq("id", 0).execute()

    print("🚀 Seeding database...")
    batch = []
    for country in data:
        name = country.get("name", {}).get("common", "Unknown")
        flag_url = country.get("flags", {}).get("png") or country.get("flags", {}).get("svg")
        region = country.get("region", "Other")

        if name and flag_url:
            batch.append({
                "name": name,
                "flag_url": flag_url,
                "region": region
            })

    # Insert in batches of 50 to avoid request size limits
    for i in range(0, len(batch), 50):
        chunk = batch[i:i+50]
        try:
            db.table("countries").insert(chunk).execute()
            print(f"📦 Inserted {min(i+50, len(batch))} / {len(batch)}")
        except Exception as e:
            print(f"⚠️ Error inserting chunk: {e}")

    print("✨ Seeding complete!")

if __name__ == "__main__":
    asyncio.run(seed_countries())
