import os
import sqlite3
import datetime
import random

def create_metadata_db(db_path):
    print(f"Creating metadata database at: {db_path}")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # Create users
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        email TEXT UNIQUE,
        password_hash TEXT,
        role TEXT,
        created_at DATETIME
    );
    """)

    # Create connected_databases
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS connected_databases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        db_type TEXT,
        host TEXT,
        port INTEGER,
        username TEXT,
        database_name TEXT,
        connection_string TEXT,
        created_at DATETIME
    );
    """)

    # Create schema_metadata
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS schema_metadata (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        database_id INTEGER,
        table_name TEXT,
        column_name TEXT,
        data_type TEXT,
        nullable BOOLEAN,
        primary_key BOOLEAN,
        foreign_key BOOLEAN,
        foreign_to_table TEXT,
        foreign_to_column TEXT
    );
    """)

    # Create query_history
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS query_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        database_id INTEGER,
        question TEXT,
        generated_sql TEXT,
        execution_time REAL,
        status TEXT,
        error_message TEXT,
        created_at DATETIME
    );
    """)

    # Create query_results_cache
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS query_results_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        query_hash TEXT UNIQUE,
        result_json TEXT,
        created_at DATETIME
    );
    """)

    # Create visualizations
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS visualizations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        query_id INTEGER,
        chart_type TEXT,
        chart_config TEXT,
        created_at DATETIME
    );
    """)

    # Create dashboards
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS dashboards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        description TEXT,
        created_at DATETIME
    );
    """)

    # Create dashboard_widgets
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS dashboard_widgets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dashboard_id INTEGER,
        visualization_id INTEGER,
        position_x INTEGER,
        position_y INTEGER,
        width INTEGER,
        height INTEGER
    );
    """)

    # Create ai_insights
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS ai_insights (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        query_id INTEGER,
        insight TEXT,
        created_at DATETIME
    );
    """)

    # Insert default admin user if not exists (hashed password for 'admin123' is dummy)
    cursor.execute("SELECT count(*) FROM users WHERE email = 'admin@voice2viz.ai'")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO users (name, email, password_hash, role, created_at)
        VALUES ('Administrator', 'admin@voice2viz.ai', '$2a$10$Xm5h66cWk510xG524tZ4ue27zM9G5Tep5ZcE584yYbeEGeiV8FfP2', 'admin', ?)
        """, (datetime.datetime.now().isoformat(),))
    
    conn.commit()
    conn.close()
    print("Metadata database created successfully.")

def create_sample_sales_db(db_path):
    print(f"Creating sample sales database at: {db_path}")
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except Exception as e:
            print(f"Failed to remove old sample database: {e}")
            
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # 1. Create categories table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE,
        description TEXT
    );
    """)

    # 2. Create suppliers table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_name TEXT,
        contact_name TEXT,
        city TEXT,
        country TEXT,
        phone TEXT
    );
    """)

    # 3. Create products table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE,
        category_id INTEGER,
        supplier_id INTEGER,
        unit_price REAL,
        stock_quantity INTEGER,
        FOREIGN KEY (category_id) REFERENCES categories(id),
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
    """)

    # 4. Create warehouses table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS warehouses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
