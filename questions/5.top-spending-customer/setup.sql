DROP TABLE IF EXISTS orders;

CREATE TABLE orders (
    id INTEGER,
    customer_id INTEGER,
    amount INTEGER
);

INSERT INTO orders VALUES
(1,1,100),(2,1,200),(3,2,500),(4,2,100);
