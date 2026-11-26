import os
import sys
import shutil
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

def get_dir_size(path: Path) -> int:
    total = 0
    if not path.exists():
        return 0
    for p in path.rglob("*"):
        if p.is_file():
            try:
                total += p.stat().st_size
            except Exception:
                pass
    return total

def format_size(size_bytes: int) -> str:
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.2f} KB"
    else:
        return f"{size_bytes / (1024 * 1024):.2f} MB"

def cleanup():
    print("=" * 60)
    print("ForensiX AI — Comprehensive Repository Cleanup")
    print("=" * 60)
    
    initial_total_size = get_dir_size(BASE_DIR)
    print(f"Initial Workspace Total Size: {format_size(initial_total_size)}")
    
    removed_files_count = 0
    freed_bytes = 0

    # 1. Remove root temporary files
    root_temp_files = [
        BASE_DIR / "test_audio.mp3",
        BASE_DIR / "temp_sample.mp3",
    ]
    for f in root_temp_files:
        if f.exists():
            sz = f.stat().st_size
            f.unlink()
            freed_bytes += sz
            removed_files_count += 1
            print(f"[REMOVED] Temporary root file: {f.name} ({format_size(sz)})")

    # 2. Remove docs/recordings (intermediate Playwright video scratch)
    recordings_dir = BASE_DIR / "docs" / "recordings"
    if recordings_dir.exists():
        sz = get_dir_size(recordings_dir)
        count = sum(1 for _ in recordings_dir.rglob("*") if _.is_file())
        shutil.rmtree(recordings_dir, ignore_errors=True)
        freed_bytes += sz
        removed_files_count += count
        print(f"[REMOVED] Intermediate recording scratch: docs/recordings ({count} files, {format_size(sz)})")

    # 3. Remove temp_audio if exists
    temp_audio = BASE_DIR / "docs" / "temp_audio"
    if temp_audio.exists():
        sz = get_dir_size(temp_audio)
        shutil.rmtree(temp_audio, ignore_errors=True)
        freed_bytes += sz
        print(f"[REMOVED] Temporary audio directory ({format_size(sz)})")

    # 4. Remove obsolete database files in data/
    obsolete_dbs = [
        BASE_DIR / "data" / "test_forensix.db",
        BASE_DIR / "data" / "forensix.db",
    ]
    for db in obsolete_dbs:
        if db.exists():
            sz = db.stat().st_size
            db.unlink()
            freed_bytes += sz
            removed_files_count += 1
            print(f"[REMOVED] Obsolete database: {db.name} ({format_size(sz)})")

    # 5. Clean test reports in data/reports (keep .gitkeep)
    reports_dir = BASE_DIR / "data" / "reports"
    if reports_dir.exists():
        for f in reports_dir.glob("*.pdf"):
            sz = f.stat().st_size
            f.unlink()
            freed_bytes += sz
            removed_files_count += 1
        print(f"[CLEANED] Test reports in data/reports (preserved .gitkeep)")

    # 6. Clean data/working (keep .gitkeep)
    working_dir = BASE_DIR / "data" / "working"
    if working_dir.exists():
        for f in working_dir.iterdir():
            if f.is_file() and f.name != ".gitkeep":
                sz = f.stat().st_size
                f.unlink()
                freed_bytes += sz
                removed_files_count += 1
        print(f"[CLEANED] Working directory in data/working (preserved .gitkeep)")

    # 7. Clean orphan uploads in data/uploads
    # Keep only authentic active case files: CAS-2026-4323_a78a1ab4_cloudtrail_s3_tampering_audit.json and .gitkeep
    uploads_dir = BASE_DIR / "data" / "uploads"
    if uploads_dir.exists():
        KEEP_FILES = {
            ".gitkeep",
            "CAS-2026-4323_a78a1ab4_cloudtrail_s3_tampering_audit.json",
            "CASE-2026-1038_a63cd9f6_RCCSIFD-V1-2025.pdf",
        }
        orphan_count = 0
        orphan_bytes = 0
        for f in uploads_dir.iterdir():
            if f.is_file() and f.name not in KEEP_FILES:
                try:
                    sz = f.stat().st_size
                    f.unlink()
                    orphan_bytes += sz
                    orphan_count += 1
                except Exception:
                    pass
        freed_bytes += orphan_bytes
        removed_files_count += orphan_count
        print(f"[CLEANED] Orphan mock uploads: {orphan_count} files removed ({format_size(orphan_bytes)})")

    # 8. Clean python cache directories (__pycache__ and .pytest_cache)
    cache_dirs_count = 0
    cache_bytes = 0
    for p in list(BASE_DIR.rglob("__pycache__")):
        if ".venv" not in p.parts:
            sz = get_dir_size(p)
            shutil.rmtree(p, ignore_errors=True)
            cache_bytes += sz
            cache_dirs_count += 1

    pytest_cache = BASE_DIR / ".pytest_cache"
    if pytest_cache.exists():
        sz = get_dir_size(pytest_cache)
        shutil.rmtree(pytest_cache, ignore_errors=True)
        cache_bytes += sz
        cache_dirs_count += 1

    freed_bytes += cache_bytes
    print(f"[CLEANED] Python bytecaches: {cache_dirs_count} directories removed ({format_size(cache_bytes)})")

    # 9. Clean duplicate video file in docs/
    # ForensiX_AI_Workflow_Demo_Narrated.mp4 is identical to ForensiX_AI_Workflow_Demo.mp4
    # ForensiX_AI_Workflow_Demo_Narrated.webm is identical to ForensiX_AI_Workflow_Demo.webm
    narrated_dup_webm = BASE_DIR / "docs" / "ForensiX_AI_Workflow_Demo_Narrated.webm"
    if narrated_dup_webm.exists():
        sz = narrated_dup_webm.stat().st_size
        narrated_dup_webm.unlink()
        freed_bytes += sz
        removed_files_count += 1
        print(f"[DEDUPLICATED] Removed redundant copy: ForensiX_AI_Workflow_Demo_Narrated.webm ({format_size(sz)})")

    # Final summary
    final_total_size = get_dir_size(BASE_DIR)
    print("=" * 60)
    print("CLEANUP COMPLETED SUCCESSFULLY")
    print(f"Total Files Removed:       {removed_files_count}")
    print(f"Total Disk Space Freed:    {format_size(freed_bytes)}")
    print(f"Final Workspace Size:      {format_size(final_total_size)}")
    print("=" * 60)

if __name__ == "__main__":
    cleanup()
