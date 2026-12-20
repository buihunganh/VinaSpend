from fastapi import APIRouter
from sqlalchemy import func, select

from ..dependencies import CurrentUser, Db
from ..models import Transaction
from ..schemas import CategoryTotal, Summary

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/summary")
def summary(db: Db, user: CurrentUser) -> Summary:
    totals = dict(db.execute(
        select(Transaction.kind, func.sum(Transaction.amount))
        .where(Transaction.user_id == user.id, Transaction.kind.in_(("income", "expense")))
        .group_by(Transaction.kind)
    ).all())
    income = totals.get("income", 0)
    expense = totals.get("expense", 0)
    return Summary(income=income, expense=expense, net=income - expense)


@router.get("/by-category")
def by_category(db: Db, user: CurrentUser) -> list[CategoryTotal]:
    amount = func.sum(Transaction.amount).label("amount")
    rows = db.execute(
        select(Transaction.kind, Transaction.category, amount)
        .where(Transaction.user_id == user.id, Transaction.kind.in_(("income", "expense")))
        .group_by(Transaction.kind, Transaction.category)
        .order_by(amount.desc(), Transaction.category)
    ).mappings()
    return [CategoryTotal.model_validate(row) for row in rows]
