"""Run by Alembic, through db.migrate()."""

from alembic import context

if context.is_offline_mode():
    # Writes out the SQL for Postgres, without a database
    context.configure(dialect_name="postgresql", output_buffer=context.config.output_buffer)
else:
    context.configure(connection=context.config.attributes["connection"])

with context.begin_transaction():
    context.run_migrations()
