from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, or_, select
from sqlalchemy.exc import IntegrityError

from ..dependencies import CurrentUser, Db, get_user_wallet
from ..models import Transaction, TransactionKind
from ..schemas import EntryInput, RecordId, TransactionView, TransferInput

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.get("")
def list_transactions(
    db: Db,
    user: CurrentUser,
    kind: TransactionKind | None = None,
    wallet_id: RecordId | None = None,
) -> list[TransactionView]:
    query = select(Transaction).where(Transaction.user_id == user.id)
    if kind is not None:
        query = query.where(Transaction.kind == kind)
    if wallet_id is not None:
        query = query.where(or_(
            Transaction.wallet_id == wallet_id,
            Transaction.destination_wallet_id == wallet_id,
        ))
    rows = db.scalars(query.order_by(Transaction.occurred_on.desc(), Transaction.id.desc()))
    return [TransactionView.model_validate(row) for row in rows]


def save_transaction(db: Db, transaction: Transaction) -> TransactionView:
    db.add(transaction)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Không thể lưu giao dịch. Hãy kiểm tra lại ví.") from None
    return TransactionView.model_validate(transaction)


@router.post("", status_code=201)
def create_entry(data: EntryInput, db: Db, user: CurrentUser) -> TransactionView:
    get_user_wallet(db, user.id, data.wallet_id)
    return save_transaction(db, Transaction(user_id=user.id, **data.model_dump()))


@router.post("/transfer", status_code=201)
def create_transfer(data: TransferInput, db: Db, user: CurrentUser) -> TransactionView:
    get_user_wallet(db, user.id, data.wallet_id)
    get_user_wallet(db, user.id, data.destination_wallet_id)
    return save_transaction(db, Transaction(user_id=user.id, kind="transfer", **data.model_dump()))


@router.delete("/{transaction_id}", status_code=204)
def delete_transaction(transaction_id: RecordId, db: Db, user: CurrentUser) -> Response:
    deleted_id = db.scalar(
        delete(Transaction)
        .where(Transaction.id == transaction_id, Transaction.user_id == user.id)
        .returning(Transaction.id)
    )
    if deleted_id is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy giao dịch")
    db.commit()
    return Response(status_code=204)
