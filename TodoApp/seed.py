from database import SessionLocal

from models import Book

db = SessionLocal();
initial_data = [
    Book(title="Learn FastAPI", description="Finish the API tutorial", priority=5, complete=False),
    Book(title="Setup Database", description="Connect SQLite and SQLAlchemy", priority=5, complete=True),
    Book(title="Buy Groceries", description="Milk, Eggs, Bread", priority=3, complete=False),
    Book(title="Clean Room", description="Vacuum and dust", priority=2, complete=False),
    Book(title="Read a Book", description="Read 20 pages of a mystery novel", priority=1, complete=False),
    Book(title="Walk the Dog", description="30 minute walk in the park", priority=4, complete=False),
    Book(title="Pay Bills", description="Electricity and Internet", priority=5, complete=False),
    Book(title="Workout", description="Go to the gym for an hour", priority=3, complete=False),
    Book(title="Call Mom", description="Catch up on the weekend", priority=4, complete=False),
    Book(title="Plan Vacation", description="Look at flights for summer", priority=2, complete=False)
]

db.add_all(initial_data)

db.commit()

db.close()

print("Successfully added 10 rows to todos.db!")