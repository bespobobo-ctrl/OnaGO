from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AIChatMessage, AINews, AITool, BudgetEntry, User
from ..schemas import (
    AIChatIn,
    AIChatMessageOut,
    AINewsOut,
    AIToolOut,
    BudgetEntryIn,
    BudgetEntryOut,
)
from ..security import get_current_user
from ..services.ai_assistant import generate_ai_reply

router = APIRouter(prefix="/api/ai", tags=["AI Assistant, Tools, News & Budget"])


@router.get("/chat", response_model=list[AIChatMessageOut])
def get_chat_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user.id)
        .order_by(AIChatMessage.id.asc())
        .limit(40)
        .all()
    )


@router.post("/chat", response_model=AIChatMessageOut)
async def send_chat_message(
    payload: AIChatIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_msg = AIChatMessage(user_id=user.id, role="user", content=payload.message.strip())
    db.add(user_msg)
    db.commit()

    reply_text = await generate_ai_reply(payload.message.strip(), segment=user.segment)
    bot_msg = AIChatMessage(user_id=user.id, role="assistant", content=reply_text)
    db.add(bot_msg)
    db.commit()
    db.refresh(bot_msg)
    return bot_msg


@router.get("/tools", response_model=list[AIToolOut])
def list_ai_tools(db: Session = Depends(get_db)):
    return db.query(AITool).order_by(AITool.id.asc()).all()


@router.get("/news", response_model=list[AINewsOut])
def list_verified_news(db: Session = Depends(get_db)):
    return (
        db.query(AINews)
        .filter(AINews.is_published.is_(True), AINews.verification_status == "approved")
        .order_by(AINews.published_at.desc())
        .all()
    )


@router.get("/budget")
def get_budget(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    entries = (
        db.query(BudgetEntry)
        .filter(BudgetEntry.user_id == user.id)
        .order_by(BudgetEntry.id.desc())
        .limit(50)
        .all()
    )
    total_income = sum(e.amount_uzs for e in entries if e.entry_type == "income")
    total_expense = sum(e.amount_uzs for e in entries if e.entry_type == "expense")
    return {
        "total_income_uzs": total_income,
        "total_expense_uzs": total_expense,
        "balance_uzs": total_income - total_expense,
        "entries": [BudgetEntryOut.model_validate(e) for e in entries],
    }


@router.post("/budget", response_model=BudgetEntryOut)
def add_budget_entry(
    payload: BudgetEntryIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = BudgetEntry(
        user_id=user.id,
        entry_type=payload.entry_type,
        category=payload.category.strip(),
        title=payload.title.strip(),
        amount_uzs=payload.amount_uzs,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/budget/{entry_id}")
def delete_budget_entry(
    entry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(BudgetEntry)
        .filter(BudgetEntry.id == entry_id, BudgetEntry.user_id == user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Yozuv topilmadi")
    db.delete(entry)
    db.commit()
    return {"deleted": True}
