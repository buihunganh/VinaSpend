from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import case, delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError

from ..dependencies import CurrentUser, Db
from ..models import Transaction, Wallet
from ..schemas import RecordId, WalletInput, WalletView

router = APIRouter(prefix="/wallets", tags=["wallets"])


def wallets_with_balances(user_id: int):
    signed_amount = case(
        (Transaction.destination_wallet_id == Wallet.id, Transaction.amount),
        (Transaction.kind == "income", Transaction.amount),
        else_=-Transaction.amount,
    )
    balance = (
        select(func.coalesce(func.sum(signed_amount), 0))
        .where(
            Transaction.user_id == user_id,
            or_(Transaction.wallet_id == Wallet.id, Transaction.destination_wallet_id == Wallet.id),
        )
        .scalar_subquery()
    )
    return select(Wallet.id, Wallet.name, balance.label("balance")).where(Wallet.user_id == user_id)


@router.get("")
def list_wallets(db: Db, user: CurrentUser) -> list[WalletView]:
    rows = db.execute(wallets_with_balances(user.id).order_by(Wallet.id)).mappings()
    return [WalletView.model_validate(row) for row in rows]


@router.post("", status_code=201)
def create_wallet(data: WalletInput, db: Db, user: CurrentUser) -> WalletView:
    wallet = Wallet(user_id=user.id, name=data.name)
    db.add(wallet)
    db.commit()
    return WalletView(id=wallet.id, name=wallet.name, balance=0)


@router.get("/{wallet_id}")
def read_wallet(wallet_id: RecordId, db: Db, user: CurrentUser) -> WalletView:
    row = db.execute(wallets_with_balances(user.id).where(Wallet.id == wallet_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ví")
    return WalletView.model_validate(row)


@router.patch("/{wallet_id}")
def rename_wallet(wallet_id: RecordId, data: WalletInput, db: Db, user: CurrentUser) -> WalletView:
    db.execute(
        update(Wallet)
        .where(Wallet.id == wallet_id, Wallet.user_id == user.id)
        .values(name=data.name)
    )
    result = read_wallet(wallet_id, db, user)
    db.commit()
    return result


@router.delete("/{wallet_id}", status_code=204)
def delete_wallet(wallet_id: RecordId, db: Db, user: CurrentUser) -> Response:
    try:
        deleted_id = db.scalar(
            delete(Wallet)
            .where(Wallet.id == wallet_id, Wallet.user_id == user.id)
            .returning(Wallet.id)
        )
        if deleted_id is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy ví")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ví đang có giao dịch") from None
    return Response(status_code=204)
