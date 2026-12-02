import os
import shutil
from sqlalchemy import create_engine
from sqlalchemy.orm.session import sessionmaker
from sqlalchemy.ext.declarative import declarative_base

base_dir = os.path.dirname(os.path.realpath(__file__))
sqlite_name = 'movies.sqlite'
local_sqlite_path = os.path.join(base_dir, sqlite_name)

raw_db_url = (
    os.environ.get('DATABASE_URL')
    or os.environ.get('POSTGRES_URL')
    or os.environ.get('STORAGE_DATABASE_URL')
    or os.environ.get('STORAGE_POSTGRES_URL')
    or os.environ.get('STORAGE_URL')
)

if raw_db_url:
    if raw_db_url.startswith('postgres://'):
        database_url = raw_db_url.replace('postgres://', 'postgresql://', 1)
    else:
        database_url = raw_db_url
    engine = create_engine(database_url, pool_pre_ping=True, echo=False)
elif os.environ.get('VERCEL'):
    tmp_sqlite_path = os.path.join('/tmp', sqlite_name)
    if os.path.exists(local_sqlite_path) and not os.path.exists(tmp_sqlite_path):
        shutil.copyfile(local_sqlite_path, tmp_sqlite_path)
    database_url = f"sqlite:///{tmp_sqlite_path}"
    engine = create_engine(
        database_url,
        connect_args={'check_same_thread': False},
        echo=False,
    )
else:
    database_url = f"sqlite:///{local_sqlite_path}"
    engine = create_engine(
        database_url,
        connect_args={'check_same_thread': False},
        echo=True,
    )

Session = sessionmaker(bind=engine)

Base = declarative_base()
