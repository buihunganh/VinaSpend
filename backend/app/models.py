from datetime import date
from typing import Literal

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base

EntryKind = Literal["income", "expense"]
TransactionKind = Literal["income", "expense", "transfer"]


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))


class Wallet(Base):
    __tablename__ = "wallets"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(80))


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        CheckConstraint("amount > 0", name="positive_transaction_amount"),
        CheckConstraint(
            "(kind IN ('income', 'expense') AND destination_wallet_id IS NULL "
            "AND category IS NOT NULL) OR "
            "(kind = 'transfer' AND destination_wallet_id IS NOT NULL "
            "AND destination_wallet_id <> wallet_id AND category IS NULL)",
            name="valid_transaction_kind",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    wallet_id: Mapped[int] = mapped_column(ForeignKey("wallets.id"), index=True)
    destination_wallet_id: Mapped[int | None] = mapped_column(
        ForeignKey("wallets.id"), index=True
    )
    kind: Mapped[str] = mapped_column(String(8))
    amount: Mapped[int] = mapped_column(BigInteger)
    category: Mapped[str | None] = mapped_column(String(80))
    occurred_on: Mapped[date]
