"""
ForensiX AI - MongoDB Credential Store & Identity Management Layer
Provides secure storage and synchronization for user authentication credentials,
audit events, and security access logs in MongoDB collections.
"""

import logging
import time
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
import pymongo
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

_mongo_client: Optional[MongoClient] = None
_mongo_available: Optional[bool] = None
_last_failure_time: float = 0.0


def get_mongo_client() -> Optional[MongoClient]:
    """
    Returns a singleton MongoClient instance configured with resilient timeouts and TLS.
    Caches connection failures to avoid recurring network latency when offline.
    """
    global _mongo_client, _mongo_available, _last_failure_time

    # If recently failed (within 30 seconds), return None immediately without blocking
    if _mongo_available is False and (time.time() - _last_failure_time < 30.0):
        return None

    if _mongo_client is not None and _mongo_available is True:
        return _mongo_client

    try:
        import certifi
        uri = settings.MONGODB_URI or settings.MONGODB_URL
        tls_kwargs = {}
        if "mongodb+srv://" in uri or "ssl=true" in uri.lower() or "tls=true" in uri.lower():
            tls_kwargs["tlsCAFile"] = certifi.where()

        client = MongoClient(
            uri,
            serverSelectionTimeoutMS=2000,
            connectTimeoutMS=2000,
            socketTimeoutMS=3000,
            **tls_kwargs
        )
        client.admin.command('ping')
        _mongo_client = client
        _mongo_available = True
        return _mongo_client
    except Exception as e:
        logger.debug(f"MongoClient connection probe failed: {e}")
        _mongo_client = None
        _mongo_available = False
        _last_failure_time = time.time()
        return None


def reset_mongo_client() -> None:
    """Closes and resets the cached MongoClient instance."""
    global _mongo_client, _mongo_available, _last_failure_time
    if _mongo_client is not None:
        try:
            _mongo_client.close()
        except Exception:
            pass
    _mongo_client = None
    _mongo_available = None
    _last_failure_time = 0.0


def get_mongo_db():
    """
    Returns the designated ForensiX AI MongoDB database instance or None.
    """
    client = get_mongo_client()
    if client is not None:
        return client[settings.MONGODB_DB_NAME]
    return None


def sanitize_mongo_url(url: str) -> str:
    """Masks credentials in MongoDB connection string for safe reporting."""
    if "@" in url:
        try:
            prefix = url.split("://")[0] + "://"
            host_part = url.split("@")[1]
            host_clean = host_part.split("?")[0]
            return f"{prefix}****:****@{host_clean}"
        except Exception:
            return "mongodb+srv://****:****@cluster..."
    return url


def check_mongodb_connection() -> Dict[str, Any]:
    """
    Probes MongoDB connectivity and returns live status telemetry.
    """
    client = get_mongo_client()
    sanitized_url = sanitize_mongo_url(settings.MONGODB_URL)
    
    if client is None:
        return {
            "connected": False,
            "url": sanitized_url,
            "db_name": settings.MONGODB_DB_NAME,
            "collections": [],
            "users_count": 0,
            "audit_logs_count": 0,
            "error": "MongoClient initialization failed",
            "storage_engine": "SQLite Primary / MongoDB Standby",
        }
        
    try:
        # Run lightweight ping command with 1.5s timeout
        client.admin.command('ping')
        db = client[settings.MONGODB_DB_NAME]
        collections = db.list_collection_names()
        
        users_count = db["users"].count_documents({}) if "users" in collections else 0
        audit_count = db["audit_logs"].count_documents({}) if "audit_logs" in collections else 0
        
        return {
            "connected": True,
            "url": sanitized_url,
            "db_name": settings.MONGODB_DB_NAME,
            "collections": collections,
            "users_count": users_count,
            "audit_logs_count": audit_count,
            "error": None,
            "storage_engine": "MongoDB Active + SQLite Sync",
        }
    except (ConnectionFailure, ServerSelectionTimeoutError, Exception) as e:
        return {
            "connected": False,
            "url": sanitized_url,
            "db_name": settings.MONGODB_DB_NAME,
            "collections": [],
            "users_count": 0,
            "audit_logs_count": 0,
            "error": f"MongoDB not responding at {sanitized_url} ({str(e)})",
            "storage_engine": "SQLite Active / MongoDB Standby",
        }


def init_mongo_indexes():
    """
    Creates necessary unique constraints on MongoDB user collections if connected.
    """
    status = check_mongodb_connection()
    if not status["connected"]:
        logger.info("MongoDB standby mode: Skipping index initialization.")
        return
        
    try:
        db = get_mongo_db()
        if db is not None:
            db["users"].create_index("email", unique=True, sparse=True)
            db["users"].create_index("username", unique=True, sparse=True)
            db["audit_logs"].create_index("timestamp")
            db["audit_logs"].create_index("actor")
            logger.info("MongoDB unique indexes verified on users and audit_logs collections.")
    except Exception as e:
        logger.warning(f"Failed to create MongoDB indexes: {e}")


def mongo_save_user(user_doc: Dict[str, Any]) -> bool:
    """
    Upserts a user record with hashed credentials into MongoDB.
    """
    try:
        db = get_mongo_db()
        if db is None:
            return False
            
        now_iso = datetime.now(timezone.utc).isoformat()
        doc = dict(user_doc)
        doc.setdefault("updated_at", now_iso)
        
        db["users"].update_one(
            {"id": doc["id"]},
            {"$set": doc},
            upsert=True
        )
        return True
    except Exception as e:
        logger.warning(f"Could not persist user to MongoDB: {e}")
        return False


def mongo_get_user(identifier: str) -> Optional[Dict[str, Any]]:
    """
    Fetches a user document by either username or email from MongoDB.
    """
    try:
        db = get_mongo_db()
        if db is None:
            return None
            
        clean_id = identifier.strip().lower()
        query = {
            "$or": [
                {"email": {"$regex": f"^{clean_id}$", "$options": "i"}},
                {"username": {"$regex": f"^{clean_id}$", "$options": "i"}}
            ]
        }
        return db["users"].find_one(query)
    except Exception as e:
        logger.warning(f"MongoDB query failed for identifier {identifier}: {e}")
        return None


def mongo_record_audit(
    event_type: str,
    actor: str,
    details: Dict[str, Any],
    ip_address: Optional[str] = None
) -> bool:
    """
    Records an immutable security audit event in MongoDB.
    """
    try:
        db = get_mongo_db()
        if db is None:
            return False
            
        audit_entry = {
            "event_type": event_type,
            "actor": actor,
            "details": details,
            "ip_address": ip_address,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        db["audit_logs"].insert_one(audit_entry)
        return True
    except Exception as e:
        logger.debug(f"Could not record audit log to MongoDB: {e}")
        return False


def sync_sqlite_users_to_mongo(db) -> int:
    """
    Synchronizes all active investigators and administrators from SQLite
    to MongoDB Atlas credential storage and initializes unique indexes.
    """
    try:
        init_mongo_indexes()
        from backend.app.models.user import User
        users = db.query(User).filter(User.is_active == True).all()
        synced = 0
        for u in users:
            ok = mongo_save_user({
                "id": u.id,
                "email": u.email,
                "username": u.username,
                "hashed_password": u.hashed_password,
                "full_name": u.full_name,
                "role": u.role,
                "organization": u.organization,
                "account_status": u.account_status,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if hasattr(u.created_at, 'isoformat') else str(u.created_at),
            })
            if ok:
                synced += 1
        logger.info(f"Synchronized {synced} investigator account(s) to MongoDB Atlas.")
        return synced
    except Exception as e:
        logger.warning(f"Could not sync users to MongoDB Atlas: {e}")
        return 0
