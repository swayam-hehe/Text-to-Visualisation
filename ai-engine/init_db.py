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
        name TEXT,
        location TEXT,
        capacity INTEGER
    );
    """)

    # 5. Create inventory table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        warehouse_id INTEGER,
        product_id INTEGER,
        quantity_on_hand INTEGER,
        last_updated DATETIME,
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    );
    """)

    # 6. Create customers table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        email TEXT UNIQUE,
        city TEXT,
        country TEXT,
        segment TEXT,
        created_at DATETIME
    );
    """)

    # 7. Create employees table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT,
        last_name TEXT,
        title TEXT,
        department TEXT,
        email TEXT
    );
    """)

    # 8. Create sales table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER,
        product_id INTEGER,
        employee_id INTEGER,
        sale_date DATE,
        quantity INTEGER,
        total_amount REAL,
        FOREIGN KEY (customer_id) REFERENCES customers(id),
        FOREIGN KEY (product_id) REFERENCES products(id),
        FOREIGN KEY (employee_id) REFERENCES employees(id)
    );
    """)

    # 9. Create payments table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER,
        payment_date DATE,
        payment_method TEXT,
        amount REAL,
        status TEXT,
        FOREIGN KEY (sale_id) REFERENCES sales(id)
    );
    """)

    # 10. Create reviews table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER,
        customer_id INTEGER,
        rating INTEGER,
        comment TEXT,
        review_date DATE,
        FOREIGN KEY (product_id) REFERENCES products(id),
        FOREIGN KEY (customer_id) REFERENCES customers(id)
    );
    """)

    # Seed 1. Categories
    categories = [
        ("Electronics", "Gadgets, devices, and accessories"),
        ("Furniture", "Office and home furniture"),
        ("Office Supplies", "Stationery, paper, and organizers"),
        ("Apparel", "Clothing, footwear, and apparel"),
        ("Books", "Educational, fiction, and journals"),
        ("Sports & Outdoors", "Fitness gear, camping, and outdoor equipment"),
        ("Home & Kitchen", "Appliances, cookware, and home decor"),
        ("Beauty & Personal Care", "Cosmetics, skincare, and personal hygiene"),
        ("Automotive", "Car care, accessories, and replacement parts"),
        ("Toys & Games", "Board games, active toys, and puzzles")
    ]
    cursor.executemany("INSERT INTO categories (name, description) VALUES (?, ?)", categories)

    # Seed 2. Suppliers
    suppliers = [
        ("Apex Tech Supply", "John Doe", "New York", "USA", "555-0101"),
        ("Global Timber Co", "Jane Smith", "Vancouver", "Canada", "555-0102"),
        ("Office Depot Distributors", "Bob Johnson", "Chicago", "USA", "555-0103"),
        ("Fashion Hub International", "Alice Brown", "Milan", "Italy", "555-0104"),
        ("Chronicle Book Dist", "David Wilson", "London", "UK", "555-0105"),
        ("GearUp Outdoors", "Emma Davis", "Denver", "USA", "555-0106"),
        ("Kitchen & Hearth Ltd", "Frank Miller", "Munich", "Germany", "555-0107"),
        ("Radiant Beauty Corp", "Grace Lee", "Paris", "France", "555-0108"),
        ("Detroit Auto Parts", "Henry Ford", "Detroit", "USA", "555-0109"),
        ("Toyland Wholesale", "Ivy Chen", "Tokyo", "Japan", "555-0110"),
        ("Beta Electronics", "Kevin Patel", "Mumbai", "India", "555-0111"),
        ("Nordic Design Studio", "Lars Olsen", "Copenhagen", "Denmark", "555-0112"),
        ("Apparel Source Group", "Mia Wong", "Hong Kong", "China", "555-0113"),
        ("Reader Choice Ltd", "Nate Harris", "Sydney", "Australia", "555-0114"),
        ("Summit Sports Inc", "Olivia Martinez", "Seattle", "USA", "555-0115"),
        ("EcoHome Solutions", "Peter Krauss", "Vienna", "Austria", "555-0116"),
        ("Gloss & Glow Brands", "Quinn Jones", "Los Angeles", "USA", "555-0117"),
        ("EuroCar Imports", "Rene Dupont", "Lyon", "France", "555-0118"),
        ("PlayTime Co", "Sarah Connor", "Austin", "USA", "555-0119"),
        ("Universal Logistics", "Thomas Muller", "Berlin", "Germany", "555-0120")
    ]
    cursor.executemany("INSERT INTO suppliers (company_name, contact_name, city, country, phone) VALUES (?, ?, ?, ?, ?)", suppliers)

    # Seed 3. Products (10 per category)
    products = [
        # Electronics
        ("Smartphone Pro", 1, 1, 899.99, 150),
        ("Noise Cancelling Headphones", 1, 1, 249.99, 300),
        ("Smart Watch Series 5", 1, 11, 349.99, 200),
        ("UltraWide Monitor 34\"", 1, 11, 499.99, 80),
        ("Mechanical Keyboard", 1, 1, 129.99, 250),
        ("Bluetooth Speaker Waterproof", 1, 11, 79.99, 450),
        ("USB-C Docking Station", 1, 1, 149.99, 180),
        ("1080p Webcam AutoFocus", 1, 1, 59.99, 320),
        ("Wireless Charger Pad", 1, 11, 29.99, 600),
        ("Tablet Lite 10\"", 1, 1, 199.99, 140),
        # Furniture
        ("Ergonomic Office Chair", 2, 2, 299.99, 120),
        ("Standing Desk Birch", 2, 2, 599.99, 60),
        ("Bookshelf 5-Tier", 2, 12, 149.99, 100),
        ("Leather Recliner", 2, 2, 799.99, 40),
        ("Coffee Table Oak", 2, 12, 199.99, 85),
        ("Dining Table Set", 2, 2, 899.99, 25),
        ("Nightstand with Drawer", 2, 12, 89.99, 150),
        ("File Cabinet Metal", 2, 2, 119.99, 90),
        ("Desk Lamp LED", 2, 12, 45.00, 300),
        ("Armchair Velvet", 2, 2, 349.99, 50),
        # Office Supplies
        ("Premium Notebook Set", 3, 3, 19.99, 1000),
        ("Gel Pens Pack of 12", 3, 3, 14.99, 1500),
        ("Dry Erase Whiteboard", 3, 3, 89.99, 110),
        ("Heavy Duty Stapler", 3, 13, 24.99, 400),
        ("Paper Shredder MicroCut", 3, 13, 99.99, 80),
        ("Binder Clips Assorted", 3, 3, 8.99, 2500),
        ("Printer Paper Ream", 3, 3, 6.99, 3000),
        ("Desk Organizer Mesh", 3, 13, 15.49, 600),
        ("Sticky Notes Cube", 3, 3, 11.99, 2000),
        ("Scissors Precision", 3, 13, 5.99, 800),
        # Apparel
        ("Activewear Running Jacket", 4, 4, 79.99, 300),
        ("Leather Sneakers", 4, 4, 119.99, 180),
        ("Cotton T-Shirt Basic", 4, 14, 14.99, 1200),
        ("Denim Jeans Classic", 4, 4, 59.99, 500),
        ("Wool Sweater Crewneck", 4, 14, 69.99, 250),
        ("Running Shoes Cushion", 4, 4, 89.99, 400),
        ("Baseball Cap Adjustable", 4, 14, 19.99, 700),
        ("Winter Coat Heavy", 4, 4, 149.99, 100),
        ("Leather Belt Dress", 4, 14, 29.99, 600),
        ("Socks Athletic 6-Pack", 4, 4, 15.99, 1500),
        # Books
        ("Introduction to SQL", 5, 5, 49.99, 400),
        ("Data Visualization Guide", 5, 5, 39.99, 500),
        ("Python Programming 101", 5, 15, 45.00, 350),
        ("The Lean Startup", 5, 5, 24.99, 600),
        ("Design Patterns in JS", 5, 15, 49.99, 200),
        ("Algorithmic Trading", 5, 5, 79.99, 150),
        ("Machine Learning Basic", 5, 15, 64.99, 250),
        ("System Architecture Master", 5, 5, 89.99, 180),
        ("Clean Code Manual", 5, 15, 37.99, 450),
        ("The Pragmatic Programmer", 5, 5, 42.50, 400),
