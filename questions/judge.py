import sqlite3
from pathlib import Path
import sys


def run_query(cursor, sql):
    cursor.execute(sql)
    return cursor.fetchall()


def load_file(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def judge(question_folder):

    folder = Path(question_folder)

    setup_sql = load_file(folder / "setup.sql")
    expected_sql = load_file(folder / "expected.sql")
    solution_sql = load_file(folder / "solution.sql")

    conn = sqlite3.connect(":memory:")
    cursor = conn.cursor()

    try:
        cursor.executescript(setup_sql)

        expected_result = run_query(cursor, expected_sql)
        student_result = run_query(cursor, solution_sql)

        if expected_result == student_result:
            print("\n✅ CORRECT\n")
        else:
            print("\n❌ INCORRECT\n")

            print("Expected:")
            for row in expected_result:
                print(row)

            print("\nGot:")
            for row in student_result:
                print(row)

    except Exception as e:
        print("\n💥 SQL ERROR\n")
        print(e)

    finally:
        conn.close()


if __name__ == "__main__":

    if len(sys.argv) != 2:
        print("Usage:")
        print("python judge.py question_01")
        sys.exit(1)

    judge(sys.argv[1])