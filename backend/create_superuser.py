"""
Seed script — create or promote a superuser.

Usage (inside the backend container):
    python create_superuser.py                        # interactive
    python create_superuser.py --email admin@zen.com  # promote existing user
"""
import asyncio
import argparse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.core.security import get_password_hash
from app.models.user import User
from app.core.database import Base


async def main(email: str | None = None):
    engine = create_async_engine(settings.DATABASE_URL)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        if email:
            # Try to find existing user
            result = await session.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()

            if user:
                if user.is_superuser:
                    print(f"✅ {email} zaten superuser.")
                else:
                    user.is_superuser = True
                    session.add(user)
                    await session.commit()
                    print(f"✅ {email} superuser olarak yükseltildi!")
            else:
                # Create new superuser
                password = input("Yeni superuser şifresi: ").strip()
                full_name = input("Ad Soyad: ").strip() or "Admin"
                user = User(
                    email=email,
                    full_name=full_name,
                    hashed_password=get_password_hash(password),
                    is_superuser=True,
                    is_active=True,
                )
                session.add(user)
                await session.commit()
                print(f"✅ Yeni superuser oluşturuldu: {email}")
        else:
            # Interactive mode
            email = input("Superuser email: ").strip()
            result = await session.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()

            if user:
                user.is_superuser = True
                session.add(user)
                await session.commit()
                print(f"✅ {email} superuser olarak yükseltildi!")
            else:
                password = input("Şifre: ").strip()
                full_name = input("Ad Soyad: ").strip() or "Admin"
                user = User(
                    email=email,
                    full_name=full_name,
                    hashed_password=get_password_hash(password),
                    is_superuser=True,
                    is_active=True,
                )
                session.add(user)
                await session.commit()
                print(f"✅ Yeni superuser oluşturuldu: {email}")

    await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create or promote a superuser")
    parser.add_argument("--email", type=str, help="Email of the user to promote/create")
    args = parser.parse_args()
    asyncio.run(main(args.email))
