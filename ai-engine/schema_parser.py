import sqlite3
import os

def parse_sqlite_schema(db_path, database_id, metadata_conn):
    """
    Parses an SQLite database schema and inserts columns/keys into the schema_metadata table.
    """
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"SQLite file not found at: {db_path}")

    target_conn = sqlite3.connect(db_path)
    target_cursor = target_conn.cursor()

    # Get list of tables
    target_cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
    tables = [row[0] for row in target_cursor.fetchall()]

    metadata_cursor = metadata_conn.cursor()

    # Clear existing schema metadata for this database
    metadata_cursor.execute("DELETE FROM schema_metadata WHERE database_id = ?", (database_id,))

    for table in tables:
        # Get column info: cid, name, type, notnull, dflt_value, pk
        target_cursor.execute(f"PRAGMA table_info({table});")
        columns = target_cursor.fetchall()

        # Get foreign keys: id, seq, table, from, to, on_update, on_delete, match
        target_cursor.execute(f"PRAGMA foreign_key_list({table});")
        fk_list = target_cursor.fetchall()
        
        # Build a map of foreign keys
        fk_map = {}
        for fk in fk_list:
            from_col = fk[3]
            to_table = fk[2]
            to_col = fk[4]
            fk_map[from_col] = (to_table, to_col)

        for col in columns:
            col_name = col[1]
            col_type = col[2]
            notnull = col[3]
            is_pk = col[5] > 0
            
            is_fk = col_name in fk_map
            foreign_to_table = fk_map[col_name][0] if is_fk else None
            foreign_to_column = fk_map[col_name][1] if is_fk else None
            
            metadata_cursor.execute("""
            INSERT INTO schema_metadata (
                database_id, table_name, column_name, data_type, 
                nullable, primary_key, foreign_key, foreign_to_table, foreign_to_column
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                database_id, table, col_name, col_type,
                not notnull, is_pk, is_fk, foreign_to_table, foreign_to_column
            ))

    metadata_conn.commit()
    target_conn.close()
    return tables

def parse_postgresql_schema(conn_str, database_id, metadata_conn):
    """
    Parses a PostgreSQL schema. Note: Needs psycopg2.
    We fetch from information_schema.
    """
    import psycopg2
    target_conn = psycopg2.connect(conn_str)
    target_cursor = target_conn.cursor()

    metadata_cursor = metadata_conn.cursor()
    metadata_cursor.execute("DELETE FROM schema_metadata WHERE database_id = ?", (database_id,))

    # Get tables
    target_cursor.execute("""
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
    """)
    tables = [row[0] for row in target_cursor.fetchall()]

    for table in tables:
        # Get columns
        target_cursor.execute("""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = %s;
        """, (table,))
        cols = target_cursor.fetchall()

        # Get primary keys
        target_cursor.execute("""
            SELECT a.attname
            FROM pg_index i
            JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
            WHERE i.indrelid = %s::regclass AND i.indisprimary;
        """, (table,))
        pks = {row[0] for row in target_cursor.fetchall()}

        # Get foreign keys
        target_cursor.execute("""
            SELECT
                kcu.column_name,
                ccu.table_name AS foreign_table_name,
                ccu.column_name AS foreign_column_name
            FROM information_schema.table_constraints AS tc
            JOIN information_schema.key_column_usage AS kcu
              ON tc.constraint_name = kcu.constraint_name
              AND tc.table_schema = kcu.table_schema
            JOIN information_schema.constraint_column_usage AS ccu
              ON ccu.constraint_name = tc.constraint_name
            WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = %s;
        """, (table,))
        fks = {row[0]: (row[1], row[2]) for row in target_cursor.fetchall()}

        for col_name, data_type, is_nullable in cols:
            is_pk = col_name in pks
            is_fk = col_name in fks
