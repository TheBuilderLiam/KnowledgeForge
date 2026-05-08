"""CLI utilities: python -m app.cli create-admin"""
import asyncio
import sys


async def _create_admin(email: str, password: str, name: str):
    from app.database import init_db, AsyncSessionLocal
    from app.auth.models import User
    from app.auth.utils import hash_password
    from sqlalchemy import select

    await init_db()
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == email))
        existing = result.scalar_one_or_none()
        if existing:
            existing.role = "admin"
            existing.hashed_password = hash_password(password)
            await db.commit()
            print(f"Updated existing user '{email}' to admin.")
        else:
            user = User(
                email=email,
                hashed_password=hash_password(password),
                full_name=name,
                role="admin",
            )
            db.add(user)
            await db.commit()
            print(f"Created admin user: {email}")


def main():
    args = sys.argv[1:]
    if not args or args[0] != "create-admin":
        print("Usage: python -m app.cli create-admin")
        sys.exit(1)

    email = input("Admin email: ").strip()
    password = input("Admin password: ").strip()
    name = input("Full name (optional): ").strip()
    asyncio.run(_create_admin(email, password, name))


if __name__ == "__main__":
    main()
