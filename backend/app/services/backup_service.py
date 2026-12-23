import gzip
import shutil
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from ..config import settings
from ..models import BackupLog


def create_database_backup(db: Session) -> BackupLog:
    backup_dir: Path = settings.backup_dir
    backup_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if settings.database_url.startswith("sqlite"):
        db_path_str = settings.database_url.replace("sqlite:///", "", 1)
        source_path = Path(db_path_str)
        filename = f"onalar_dokoni_sqlite_{timestamp}.db.gz"
        target_path = backup_dir / filename
        db_engine = "sqlite"

        if source_path.exists():
            with open(source_path, "rb") as f_in, gzip.open(target_path, "wb") as f_out:
                shutil.copyfileobj(f_in, f_out)
            size_bytes = target_path.stat().st_size
            status = "success"
        else:
            size_bytes = 0
            status = "source_not_found"
    else:
        filename = f"onalar_dokoni_pg_{timestamp}.sql.gz"
        target_path = backup_dir / filename
        db_engine = "postgresql"
        try:
            proc = subprocess.run(
                ["pg_dump", settings.database_url, "--no-owner", "--no-acl"],
                capture_output=True,
                check=True,
            )
            with gzip.open(target_path, "wb") as f_out:
                f_out.write(proc.stdout)
            size_bytes = target_path.stat().st_size
            status = "success"
        except Exception:
            size_bytes = 0
            status = "pg_dump_unavailable"

    # Retention cleanup
    cutoff = datetime.now(timezone.utc) - timedelta(days=settings.backup_retention_days)
    for file in backup_dir.glob("onalar_dokoni_*.gz"):
        mtime = datetime.fromtimestamp(file.stat().st_mtime, tz=timezone.utc)
        if mtime < cutoff:
            file.unlink(missing_ok=True)

    log = BackupLog(
        filename=filename,
        size_bytes=size_bytes,
        db_engine=db_engine,
        status=status,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log
