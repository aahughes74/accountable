"""Stage rules that need no database."""

from datetime import date, timedelta
from typing import Literal, get_args

from accountable.errors import InvalidInput

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: tuple[Stage, ...] = get_args(Stage)
OPEN_STAGES = STAGES[:4]
PROBABILITY: dict[Stage, int] = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
DAYS_TO_CLOSE = 30


def is_open(stage: Stage) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: Stage, close_date: date, today: date) -> bool:
    return is_open(stage) and close_date < today


def settle(
    stage: Stage,
    today: date,
    *,
    entering: bool,
    probability: int | None,
    close_date: date | None,
    old_probability: int | None = None,
    old_close_date: date | None = None,
) -> tuple[int, date]:
    """The probability and close date a deal ends up with.

    `entering` is true when the deal is new or its stage is changing. `probability` and
    `close_date` are what the user sent, or None.
    """
    closed = not is_open(stage)
    if close_date is None:
        if closed:
            close_date = today if entering else old_close_date
        else:
            close_date = old_close_date or today + timedelta(days=DAYS_TO_CLOSE)
    elif closed and close_date > today:
        raise InvalidInput({"close_date": "A closed deal's close date can't be in the future"})

    if closed or (probability is None and entering):
        probability = PROBABILITY[stage]
    elif probability is None:
        probability = old_probability
    if probability is None or close_date is None:
        raise ValueError("A deal that stays in its stage needs its old probability and close date")
    return probability, close_date
