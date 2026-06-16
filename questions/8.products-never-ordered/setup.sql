DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS orders;

CREATE TABLE products (id INTEGER);
CREATE TABLE orders (product_id INTEGER);

INSERT INTO products VALUES (1),(2),(3);
INSERT INTO orders VALUES (1),(1);
