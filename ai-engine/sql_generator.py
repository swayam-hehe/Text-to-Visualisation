import os
import sqlite3
import re
from groq import Groq

def get_database_schema_text(database_id, metadata_db_path="ai-engine/metadata.db"):
    """
    Retrieves the schema for a database from metadata.db and formats it as text.
    """
    conn = sqlite3.connect(metadata_db_path)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT table_name, column_name, data_type, primary_key, foreign_key, foreign_to_table, foreign_to_column
        FROM schema_metadata
        WHERE database_id = ?
        ORDER BY table_name, id
    """, (database_id,))
    rows = cursor.fetchall()
    conn.close()

    if not rows:
        return "No schema metadata found for this database. Please parse the schema first."

    schema_dict = {}
    for table_name, col_name, data_type, pk, fk, f_table, f_col in rows:
        if table_name not in schema_dict:
            schema_dict[table_name] = []
        
        col_desc = f"{col_name} ({data_type})"
        if pk:
            col_desc += " PRIMARY KEY"
        if fk:
            col_desc += f" FOREIGN KEY REFERENCES {f_table}({f_col})"
        schema_dict[table_name].append(col_desc)

    schema_text = ""
    for table_name, cols in schema_dict.items():
        schema_text += f"Table: {table_name}\n"
        for col in cols:
            schema_text += f"  - {col}\n"
        schema_text += "\n"
    
    return schema_text

def generate_sql_rule_based(question: str, schema_text: str) -> str:
    """
    A smart rule-based local NLP fallback that matches questions and generates
    correct SQL for the sample_sales.db schema when no Groq API Key is present.
    """
    q = question.lower().strip()
    
    # 1. Top 10 products by revenue
    if "top" in q and "products" in q and ("revenue" in q or "sales" in q or "amount" in q):
        limit = 10
        limit_match = re.search(r'top\s+(\d+)', q)
        if limit_match:
            limit = int(limit_match.group(1))
        return f"""SELECT p.name AS product_name, c.name AS category, SUM(s.total_amount) AS total_revenue
FROM sales s
JOIN products p ON s.product_id = p.id
JOIN categories c ON p.category_id = c.id
GROUP BY p.id, p.name, c.name
ORDER BY total_revenue DESC
LIMIT {limit};"""

    # 2. Sales / Revenue by Category
    if "sales" in q or "revenue" in q or "amount" in q:
        if "category" in q or "categories" in q:
            return """SELECT c.name AS category_name, SUM(s.total_amount) AS total_sales, COUNT(s.id) AS order_count
FROM sales s
JOIN products p ON s.product_id = p.id
JOIN categories c ON p.category_id = c.id
GROUP BY c.id, c.name
ORDER BY total_sales DESC;"""

        # 3. Monthly Sales / Revenue Over Time
        if "month" in q or "monthly" in q or "time" in q or "trend" in q:
            # Check if a specific year is mentioned
            year_clause = ""
            if "2025" in q:
                year_clause = "WHERE sale_date LIKE '2025%'"
            elif "2026" in q:
                year_clause = "WHERE sale_date LIKE '2026%'"
            
            return f"""SELECT strftime('%Y-%m', sale_date) AS month, SUM(total_amount) AS revenue, COUNT(id) AS sales_count
FROM sales
{year_clause}
GROUP BY month
ORDER BY month ASC;"""

    # 4. Customers by City / Country / Region
    if "customer" in q or "customers" in q:
        if "city" in q or "cities" in q:
            return """SELECT city, COUNT(id) AS customer_count
FROM customers
GROUP BY city
ORDER BY customer_count DESC;"""
        if "country" in q or "countries" in q:
            return """SELECT country, COUNT(id) AS customer_count
FROM customers
