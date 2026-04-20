"""Create a test admin user with known credentials."""
import asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.config import settings
from app.core.security import get_password_hash
from app.models.user import User

async def run():
    engine = create_async_engine(settings.DATABASE_URL)
    Session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with Session() as s:
        email = "admin@zenteam.com"
        r = await s.execute(select(User).where(User.email == email))
        user = r.scalar_one_or_none()
        if user:
            user.is_superuser = True
            user.hashed_password = get_password_hash("admin123")
            s.add(user)
            await s.commit()
            print("Updated existing admin user: " + email)
        else:
            user = User(
                email=email,
                full_name="System Admin",
                hashed_password=get_password_hash("admin123"),
                is_superuser=True,
                is_active=True,
            )
            s.add(user)
            await s.commit()
            print("Created new admin: " + email)

        # Also promote salihysr0@gmail.com and set known password
        r2 = await s.execute(select(User).where(User.email == "salihysr0@gmail.com"))
        u2 = r2.scalar_one_or_none()
        if u2:
            u2.is_superuser = True
            u2.hashed_password = get_password_hash("admin123")
            s.add(u2)
            await s.commit()
            print("Updated salihysr0@gmail.com with password admin123")

    await engine.dispose()

asyncio.run(run())
