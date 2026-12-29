"""The sample data: an invented company's sales over the past year.

Every date is relative to today. Records are created and moved through the same functions as
real changes, with the clock set to when each thing happened, so they obey the same rules.
Nothing is random, so the data is the same each time apart from the dates.
"""

from collections.abc import Callable
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from accountable import clock, people
from accountable.crm import activities, contacts, deals, organizations, schemas
from accountable.crm.stages import OPEN_STAGES

# name, industry, notes
ORGANIZATIONS = [
    ("Northwind Foods", "Food and drink", "Regional distributor with three warehouses."),
    ("Harbor Logistics", "Logistics", "Moves freight along the east coast."),
    ("Bluepeak Software", "Technology", "Growing fast. Budget is reviewed each quarter."),
    ("Cedar Health Group", "Healthcare", "Runs eight clinics."),
    ("Summit Construction", "Construction", None),
    ("Larkfield Schools", "Education", "Buying decisions go through the board."),
    ("Ironwood Manufacturing", "Manufacturing", "Long sales cycle, loyal once signed."),
    ("Juniper Retail", "Retail", None),
    ("Meridian Freight", "Logistics", None),
    ("Orchard Lane Bakery", "Food and drink", "Family business, second generation."),
    ("Quartz Analytics", "Technology", None),
    ("Riverbend Clinic", "Healthcare", "Prefers email to calls."),
    ("Stonebridge Builders", "Construction", None),
    ("Tidewater College", "Education", None),
    ("Vantage Tooling", "Manufacturing", None),
    ("Willow Home Goods", "Retail", "Opening two new stores next year."),
    ("Amberline Couriers", "Logistics", None),
    ("Brightwell Labs", "Healthcare", None),
    ("Copperfield Coffee", "Food and drink", None),
    ("Driftwood Studios", "Technology", None),
    ("Elmstead Academy", "Education", None),
    ("Foxglove Markets", "Retail", None),
    ("Granite Works", "Construction", "Asked for references before the first meeting."),
    ("Kestrel Components", "Manufacturing", None),
]

# Three at each of the first twelve organizations, then two at each of the others
CONTACT_NAMES = """
Ana Silva, Marcus Reed, Priya Nair, Tom Okafor, Elena Petrova, Sam Whitaker,
Grace Lin, Diego Alvarez, Hannah Cole, Ravi Menon, Laura Becker, Owen Price,
Fatima Haddad, Jonah Weiss, Mei Tanaka, Carlos Ortiz, Ingrid Larsen, Ben Carter,
Aisha Bello, Peter Novak, Chloe Martin, Kenji Mori, Sofia Rossi, Liam Doyle,
Nadia Kovac, Andre Baptiste, Julia Frank, Omar Farouk, Ruth Adler, Victor Huang,
Isla Murray, Mateo Garcia, Zoe Lambert, Arjun Shah, Helen Brooks, Felix Wagner,
Amara Obi, Lucas Meyer, Tessa Vaughn, Hugo Marin, Yara Nasser, Colin Hayes,
Leila Karimi, Noah Fischer, Bianca Moretti, Samuel Grant, Ivy Chen, Dmitri Sokolov,
Rosa Delgado, Ethan Clarke, Maya Iyer, Jack Sullivan, Clara Jensen, Kwame Mensah,
Nora Quinn, Rafael Costa, Emily Stone, Yusuf Demir, Alice Hartley, Martin Kruger
"""

JOB_TITLES = [
    "Operations Manager",
    "Finance Director",
    "Head of Purchasing",
    "Office Manager",
    "Managing Director",
    "IT Lead",
    "Sales Director",
]

STATUSES: list[schemas.Status] = ["qualified", "lead", "customer", "lead", "qualified"]

# months ago, organization, name, value
WON = [
    (11, 0, "Warehouse rollout", 18500),
    (10, 1, "Fleet tracking pilot", 9200),
    (10, 2, "Team licences", 14800),
    (9, 6, "Maintenance contract", 16400),
    (8, 3, "Clinic onboarding", 22600),
    (8, 9, "Ordering system", 7400),
    (7, 4, "Site planning package", 19800),
    (7, 7, "Store reporting", 11300),
    (7, 8, "Route planning", 27500),
    (6, 11, "Patient intake forms", 8900),
    (6, 5, "Staff training", 12700),
    (5, 14, "Quality dashboard", 21400),
    (5, 10, "Analytics add-on", 31200),
    (4, 15, "Stock system", 13600),
    (4, 16, "Dispatch tool", 17900),
    (4, 0, "Cold chain upgrade", 24300),
    (3, 17, "Lab scheduling", 29700),
    (2, 12, "Tender support", 15100),
    (2, 18, "Point of sale setup", 10800),
    (2, 2, "Support renewal", 36500),
    (1, 19, "Project workspace", 23900),
    (1, 6, "Second plant rollout", 42800),
    (0, 1, "Fleet tracking rollout", 33400),
    (0, 3, "Records migration", 19600),
]

# months ago, organization, name, value, last open stage it reached
LOST = [
    (11, 12, "Estimating tool", 12400, "qualified"),
    (10, 13, "Campus licences", 26800, "proposal"),
    (9, 14, "Line monitoring", 18900, "new"),
    (8, 15, "Loyalty programme", 9700, "negotiation"),
    (7, 16, "Parcel labels", 6300, "qualified"),
    (6, 17, "Sample tracking", 34500, "proposal"),
    (5, 18, "Franchise portal", 15800, "new"),
    (5, 19, "Render farm support", 21700, "qualified"),
    (4, 20, "Admissions system", 28400, "negotiation"),
    (3, 21, "Price checker", 7900, "new"),
    (3, 22, "Safety records", 13500, "proposal"),
    (2, 23, "Parts catalogue", 24600, "qualified"),
    (1, 4, "Equipment register", 16200, "proposal"),
    (0, 7, "Window display planner", 5400, "new"),
]

# organization, name, value, stage, days until the close date, days since it was created
OPEN = [
    (20, "Parent messaging", 8600, "new", 75, 6),
    (21, "Supplier portal", 14200, "new", 82, 9),
    (22, "Yard management", 23500, "new", 68, 12),
    (23, "Warranty tracking", 11800, "new", 88, 15),
    (13, "Library system", 19400, "new", 55, 18),
    (8, "Driver app", 27300, "new", 61, 21),
    (11, "Appointment reminders", 6900, "new", 47, 24),
    (19, "Asset library", 12500, "new", 72, 3),
    (5, "Timetabling", 17600, "new", 90, 27),
    (9, "Delivery planner", 5200, "new", -4, 40),
    (0, "Supplier scorecards", 21900, "qualified", 38, 30),
    (2, "Security review", 32400, "qualified", 52, 34),
    (4, "Plant hire tracking", 18700, "qualified", 44, 26),
    (10, "Data warehouse", 46800, "qualified", 79, 45),
    (15, "New store setup", 29500, "qualified", 58, 38),
    (16, "Proof of delivery", 9800, "qualified", 33, 22),
    (18, "Staff rota", 7600, "qualified", 29, 19),
    (12, "Document control", 13900, "qualified", -9, 62),
    (21, "Shelf audits", 10400, "qualified", 41, 31),
    (1, "Depot expansion", 58200, "proposal", 26, 56),
    (3, "Billing system", 44500, "proposal", 35, 61),
    (6, "Energy monitoring", 26100, "proposal", 49, 48),
    (14, "Tool calibration", 15300, "proposal", 18, 42),
    (17, "Compliance pack", 37900, "proposal", 63, 53),
    (23, "Forecasting", 22700, "proposal", -2, 70),
    (7, "Returns handling", 12100, "proposal", 22, 37),
    (0, "Fleet renewal", 64500, "negotiation", 11, 84),
    (2, "Enterprise agreement", 88000, "negotiation", 24, 90),
    (8, "Customs paperwork", 19900, "negotiation", 7, 66),
    (6, "Robotics support", 41200, "negotiation", 31, 77),
    (10, "Reporting service", 25800, "negotiation", -12, 88),
    (5, "Learning platform", 33600, "negotiation", 15, 72),
]

# Probabilities the salesperson changed by hand
JUDGEMENTS = {"Depot expansion": 65, "Enterprise agreement": 90, "Data warehouse": 15}

# What was logged, as type and description
TALKS: list[tuple[schemas.ActivityType, str]] = [
    ("call", "Talked through what they need and who decides."),
    ("email", "Sent an overview and two customer examples."),
    ("note", "They are comparing us with their current spreadsheet."),
    ("call", "Walked through pricing options."),
    ("email", "Answered questions about setup time."),
    ("note", "Finance wants to see a yearly price."),
    ("call", "Showed the product to the wider team."),
    ("email", "Sent the revised quote."),
    ("note", "Main concern is moving their old records."),
    ("call", "Agreed the next steps and dates."),
    ("email", "Shared the draft agreement."),
]

LEAD_TALKS: list[tuple[schemas.ActivityType, str]] = [
    ("note", "Met at the trade show and asked to stay in touch."),
    ("email", "Sent a short introduction."),
    ("call", "Quick first call. Interested, but not before next quarter."),
    ("email", "Replied with a question about pricing for small teams."),
]

# deal, days from today until due, type, description
FOLLOW_UPS: list[tuple[str, int, schemas.ActivityType, str]] = [
    ("Delivery planner", -11, "call", "Asked for a week to check the budget. Call back."),
    ("Forecasting", -7, "email", "Sent the proposal. Check that it arrived."),
    ("Document control", -5, "call", "Confirm who signs off."),
    ("Reporting service", -3, "email", "Legal is reviewing the terms. Ask for comments."),
    ("Security review", -1, "note", "Send the security answers."),
    ("Fleet renewal", 0, "call", "Call to agree the final price."),
    ("Customs paperwork", 1, "email", "Send the signed quote."),
    ("Depot expansion", 2, "call", "Go through the proposal together."),
    ("Enterprise agreement", 4, "note", "Prepare the board summary."),
    ("Tool calibration", 6, "email", "Share two references."),
    ("Billing system", 8, "call", "Follow up after their planning meeting."),
    ("New store setup", 11, "email", "Send the rollout timeline."),
    ("Learning platform", 13, "call", "Check progress with the board."),
]


class _History:
    """Things that happened in the past, run oldest first."""

    def __init__(self, connection: Connection) -> None:
        self.connection = connection
        self.today = clock.today()
        self.latest = clock.now()
        self.events: list[tuple[datetime, int, Callable[[], object]]] = []

    def on(self, day: date, action: Callable[[], object]) -> None:
        number = len(self.events)
        moment = datetime.combine(day, time(9 + number % 8, number * 7 % 60)).astimezone()
        self.events.append((min(moment, self.latest), number, action))

    def ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def months_ago(self, months: int, number: int) -> date:
        """A day in an earlier month, or in this one without going past today."""
        year, month = divmod(self.today.year * 12 + self.today.month - 1 - months, 12)
        day = 3 + number * 5 % 24
        if months == 0:
            day = max(1, self.today.day - number % 3)
        return date(year, month + 1, day)

    def run(self) -> None:
        for moment, _, action in sorted(self.events, key=lambda event: event[:2]):
            with clock.at(moment):
                action()


def _add_people(connection: Connection, history: _History) -> tuple[list[int], list[list[int]]]:
    """Returns the organization ids, and the contact ids at each organization."""
    names = [name.strip() for name in CONTACT_NAMES.split(",")]
    organization_ids: list[int] = []
    contact_ids: list[list[int]] = []
    number = 0
    for index, (name, industry, notes) in enumerate(ORGANIZATIONS):
        with clock.at(history.latest - timedelta(days=460 - index)):
            data = schemas.OrganizationCreate(
                name=name,
                website=f"{name.split()[0].lower()}.example.com",
                industry=industry,
                notes=notes,
            )
            organization_ids.append(organizations.create(connection, data, people.SAMPLE_DATA).id)
        contact_ids.append([])
        for _ in range(3 if index < 12 else 2):
            with clock.at(history.latest - timedelta(days=430 - number)):
                person = schemas.ContactCreate(
                    name=names[number],
                    email=f"{names[number].lower().replace(' ', '.')}@example.com",
                    phone=f"(312) 555-{100 + number:04}",
                    job_title=JOB_TITLES[number % len(JOB_TITLES)],
                    organization_id=organization_ids[index],
                    status=STATUSES[number % len(STATUSES)],
                )
                contact_ids[index].append(
                    contacts.create(connection, person, people.SAMPLE_DATA).id
                )
            number += 1
    return organization_ids, contact_ids


class _Sales:
    """Puts the deals, and what was logged about them, into the history."""

    def __init__(
        self, history: _History, organization_ids: list[int], contact_ids: list[list[int]]
    ) -> None:
        self.history = history
        self.connection = history.connection
        self.organization_ids = organization_ids
        self.contact_ids = contact_ids
        self.deal_ids: dict[str, int] = {}
        self.talks = 0

    def contact_for(self, organization: int, number: int) -> int:
        people = self.contact_ids[organization]
        return people[number % len(people)]

    def create(
        self,
        day: date,
        organization: int,
        name: str,
        value: int,
        close_date: date,
        number: int,
    ) -> None:
        def action() -> None:
            data = schemas.DealCreate(
                name=name,
                organization_id=self.organization_ids[organization],
                contact_id=self.contact_for(organization, number),
                value=value,
                close_date=close_date,
            )
            self.deal_ids[name] = deals.create(self.connection, data, people.SAMPLE_DATA).id

        self.history.on(day, action)

    def change(self, day: date, name: str, **changes: object) -> None:
        self.history.on(
            day,
            lambda: deals.edit(
                self.connection,
                self.deal_ids[name],
                schemas.DealPatch.model_validate(changes),
                people.SAMPLE_DATA,
            ),
        )

    def log(
        self,
        day: date,
        type_: schemas.ActivityType,
        description: str,
        deal: str | None = None,
        contact: int | None = None,
        follow_up_date: date | None = None,
        done: bool = False,
    ) -> None:
        self.history.on(
            day,
            lambda: activities.create(
                self.connection,
                schemas.ActivityCreate(
                    type=type_,
                    description=description,
                    deal_id=self.deal_ids[deal] if deal else None,
                    contact_id=contact,
                    follow_up_date=follow_up_date,
                    done=done,
                ),
                people.SAMPLE_DATA,
            ),
        )

    def talk(self, day: date, deal: str) -> None:
        self.log(day, *TALKS[self.talks % len(TALKS)], deal=deal)
        self.talks += 1


def _add_closed_deals(sales: _Sales) -> None:
    history = sales.history
    closed = [(*deal, "negotiation", "won") for deal in WON]
    closed += [(*deal, "lost") for deal in LOST]
    for number, (months, organization, name, value, reached, outcome) in enumerate(closed):
        end = history.months_ago(months, number)
        start = end - timedelta(days=60)
        sales.create(start, organization, name, value, end, number)
        for step, stage in enumerate(OPEN_STAGES[1 : OPEN_STAGES.index(reached) + 1], 1):
            sales.change(start + timedelta(days=15 * step), name, stage=stage)
        sales.change(end, name, stage=outcome)
        sales.talk(start + timedelta(days=8), name)
        if number % 2 == 0:
            sales.talk(end - timedelta(days=9), name)


def _add_open_deals(sales: _Sales) -> None:
    history = sales.history
    for number, (organization, name, value, stage, closes_in, age) in enumerate(OPEN):
        close_date = history.today + timedelta(days=closes_in)
        sales.create(history.ago(age), organization, name, value, close_date, number)
        steps = OPEN_STAGES.index(stage)
        for step in range(1, steps + 1):
            days = max(1, age - age * step // (steps + 1))
            sales.change(history.ago(days), name, stage=OPEN_STAGES[step])
        if name in JUDGEMENTS:
            sales.change(history.ago(1), name, probability=JUDGEMENTS[name])
        sales.talk(history.ago(max(1, age * 2 // 3)), name)
        sales.talk(history.ago(max(1, age // (4 + number % 5))), name)


def _add_follow_ups(sales: _Sales) -> None:
    history = sales.history
    for name, due_in, type_, description in FOLLOW_UPS:
        logged = history.ago(max(2, 4 - due_in))
        due = history.today + timedelta(days=due_in)
        sales.log(logged, type_, description, deal=name, follow_up_date=due)


def _add_lead_talks(sales: _Sales) -> None:
    history = sales.history
    for number in range(16):
        organization = 8 + number
        days = 4 + number * 11
        followed_up = number % 4 == 0
        sales.log(
            history.ago(days),
            *LEAD_TALKS[number % len(LEAD_TALKS)],
            contact=sales.contact_for(organization, 1),
            follow_up_date=history.ago(days - 3) if followed_up else None,
            done=followed_up,
        )


def add(connection: Connection) -> None:
    sample = {"id": people.SAMPLE_DATA, "name": people.SAMPLE_DATA_NAME}
    connection.execute(insert(people.people).values(sample))
    history = _History(connection)
    sales = _Sales(history, *_add_people(connection, history))
    _add_closed_deals(sales)
    _add_open_deals(sales)
    _add_follow_ups(sales)
    _add_lead_talks(sales)
    history.run()
