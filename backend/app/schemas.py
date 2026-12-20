from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

from .models import EntryKind, TransactionKind

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Amount = Annotated[int, Field(strict=True, gt=0, le=999_999_999_999)]
RecordId = Annotated[int, Field(gt=0, le=2_147_483_647)]


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Registration(Credentials):
    password: str = Field(min_length=8, max_length=128)


class UserView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class WalletInput(BaseModel):
    name: Label


class WalletView(WalletInput):
    id: int
    balance: int


class TransactionInput(BaseModel):
    wallet_id: RecordId
    amount: Amount
    occurred_on: date


class EntryInput(TransactionInput):
    kind: EntryKind
    category: Label


class TransferInput(TransactionInput):
    destination_wallet_id: RecordId

    @model_validator(mode="after")
    def validate_destination(self):
        if self.wallet_id == self.destination_wallet_id:
            raise ValueError("Ví nhận phải khác ví gửi")
        return self


class TransactionView(TransactionInput):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kind: TransactionKind
    category: str | None
    destination_wallet_id: int | None


class Summary(BaseModel):
    income: int
    expense: int
    net: int


class CategoryTotal(BaseModel):
    kind: EntryKind
    category: str
    amount: int
