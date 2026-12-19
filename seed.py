import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "sparepulse.db"

NODES_DATA = [
    # Hingna MIDC (7 units: ~21.115, 78.981 to 21.137, 78.999)
    ("Vidarbha Precision Gears Pvt Ltd", "Factory Storeroom", "Hingna MIDC", 21.1268, 78.9885, "+91 7104 234110", 12, 1),
    ("Nagpur Bearing & Belt House", "Local Dealer", "Hingna MIDC", 21.1214, 78.9932, "+91 98230 45120", 8, 1),
    ("Mahalaxmi Agro Engg Works", "Factory Storeroom", "Hingna MIDC", 21.1335, 78.9841, "+91 7104 236890", 18, 1),
    ("Shree Sai Motor Rewinding & Spares", "Repair Shop", "Hingna MIDC", 21.1182, 78.9854, "+91 94221 77312", 10, 1),
    ("Hingna Automation & Pneumatics", "Local Dealer", "Hingna MIDC", 21.1296, 78.9968, "+91 98901 66405", 7, 1),
    ("Deccan Castings Maintenance Store", "Factory Storeroom", "Hingna MIDC", 21.1160, 78.9910, "+91 7104 239015", 20, 0),
    ("Apex Hydraulic & Valve Service", "Repair Shop", "Hingna MIDC", 21.1362, 78.9945, "+91 93731 82914", 15, 1),

    # MIHAN (4 units: ~21.058, 79.028)
    ("Orange City Aero-Ancillary Stores", "Factory Storeroom", "MIHAN", 21.0612, 79.0245, "+91 712 2804411", 15, 1),
    ("MIHAN Industrial Mill Stores", "Local Dealer", "MIHAN", 21.0558, 79.0314, "+91 98231 55092", 9, 1),
    ("Central India Packaging Spares", "Factory Storeroom", "MIHAN", 21.0524, 79.0218, "+91 712 2809120", 22, 0),
    ("TechPulse Controls & Switchgear", "Repair Shop", "MIHAN", 21.0640, 79.0352, "+91 97650 31844", 12, 1),

    # Butibori MIDC (4 units: ~20.934, 79.002)
    ("Butibori Textiles Maint. Cell", "Factory Storeroom", "Butibori MIDC", 20.9375, 78.9984, "+91 7104 265301", 16, 1),
    ("Gondwana Power & Drive Traders", "Local Dealer", "Butibori MIDC", 20.9312, 79.0058, "+91 98225 90117", 10, 1),
    ("Sahyadri Polyfilms Engineering Store", "Factory Storeroom", "Butibori MIDC", 20.9280, 78.9952, "+91 7104 267840", 25, 1),
    ("Kaveri Electro-Mech Repair Hub", "Repair Shop", "Butibori MIDC", 20.9410, 79.0095, "+91 94236 12809", 14, 0),
]

# (node_index_1_based, raw_name, normalized_name, category, quantity, condition, availability_type, last_updated)
INVENTORY_DATA = [
    # Hingna MIDC parts
    (1, "SKF 6205 ball brg", "SKF 6205 Deep Groove Ball Bearing 25x52x15mm", "Bearing", 6, "Unused Spare", "Emergency Borrow", "2026-12-18 09:15"),
    (1, "TIMKEN 30206 taper rlr brg", "Timken 30206 Tapered Roller Bearing 30mm", "Bearing", 2, "New", "Sell", "2026-12-17 16:40"),
    (1, "Omron prox sensor 24V PNP", "Omron E2B M12 Inductive Proximity Sensor 24V DC PNP", "Sensor", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 11:05"),
    (2, "SKF 6205-2RS1 sealed brg", "SKF 6205-2RS1 Rubber Sealed Ball Bearing", "Bearing", 18, "New", "Sell", "2026-12-18 10:00"),
    (2, "NBC 6205 ZZ ball brg", "NBC 6205-ZZ Shielded Ball Bearing 25mm", "Bearing", 24, "New", "Sell", "2026-12-18 08:30"),
    (2, "Fenner V-Belt B-52", "Fenner Classical V-Belt B52 Section", "Belt", 14, "New", "Sell", "2026-12-18 09:45"),
    (2, "Pix X'set Vbelt B-52", "Pix Classical Wrapped V-Belt B-52", "Belt", 9, "New", "Sell", "2026-12-17 18:20"),
    (2, "SKF 6308 2Z brg", "SKF 6308-2Z Deep Groove Ball Bearing 40x90x23mm", "Bearing", 7, "New", "Sell", "2026-12-18 12:10"),
    (3, "Fenner B52 v-belt spare", "Fenner B-52 Industrial V-Belt", "Belt", 3, "Unused Spare", "Emergency Borrow", "2026-12-16 14:20"),
    (3, "L&T MNX-25 contactor 220V", "L&T MNX 25A 3-Pole AC Contactor 220V Coil", "Electrical", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 07:50"),
    (3, "24V DC Solenoid Valve 1/4", "24V DC 2/2 Way Solenoid Valve 1/4 Inch BSP", "Valve", 2, "Unused Spare", "Emergency Borrow", "2026-12-17 15:10"),
    (4, "Crompton 3HP 1440rpm mtr", "Crompton Greaves 3HP 4-Pole 3-Phase Induction Motor", "Motor", 1, "Refurbished", "Sell", "2026-12-18 10:30"),
    (4, "Siemens 5HP foot mtr rewound", "Siemens 5HP 1440RPM B3 Foot Mounted AC Motor", "Motor", 1, "Refurbished", "Emergency Borrow", "2026-12-17 19:00"),
    (4, "ABB 16A thermal OLR relay", "ABB TA25DU 16A Thermal Overload Relay", "Electrical", 4, "New", "Sell", "2026-12-18 11:40"),
    (5, "Festo 5/2 sol vlv 24VDC 1/4", "Festo 5/2 Way Solenoid Valve 24V DC 1/4 BSP", "Valve", 8, "New", "Sell", "2026-12-18 09:00"),
    (5, "Janatics 24v dc solenoid valve 1/4\"", "Janatics 3/2 Pneumatic Solenoid Valve 24V DC 1/4 BSP", "Valve", 11, "New", "Sell", "2026-12-18 13:20"),
    (5, "P+F M12 prox sens PNP NO", "Pepperl+Fuchs M12 Inductive Proximity Sensor 24V PNP NO", "Sensor", 10, "New", "Sell", "2026-12-18 12:45"),
    (5, "Autonics photo sensor 24v", "Autonics BJ10M Photoelectric Sensor 12-24V DC", "Sensor", 6, "New", "Sell", "2026-12-17 17:15"),
    (6, "FAG 6206-2RSR brg", "FAG 6206-2RSR Ball Bearing 30x62x16mm", "Bearing", 4, "Unused Spare", "Emergency Borrow", "2026-12-16 11:30"),
    (6, "Gates Hi-Power B-54 belt", "Gates B-54 Classical V-Belt", "Belt", 5, "Unused Spare", "Emergency Borrow", "2026-12-15 16:00"),
    (6, "Schneider 32A 3P MCB C-crv", "Schneider Electric 32A Triple Pole MCB C-Curve", "Electrical", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 08:15"),
    (7, "Yuken DSG-01 hyd sol vlv 24V", "Yuken DSG-01-3C2 Hydraulic Solenoid Valve 24V DC", "Valve", 3, "Refurbished", "Sell", "2026-12-18 11:20"),
    (7, "Rexroth 24VDC dir ctrl vlv", "Bosch Rexroth 4WE6 Hydraulic Directional Control Valve 24V", "Valve", 2, "New", "Sell", "2026-12-17 14:50"),

    # MIHAN parts
    (8, "SKF 6205-2Z C3 brg", "SKF 6205-2Z/C3 High Speed Ball Bearing", "Bearing", 5, "Unused Spare", "Emergency Borrow", "2026-12-18 09:30"),
    (8, "Sick opt prox sens 24V", "SICK WL12G Optical Proximity Sensor 24V DC PNP", "Sensor", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 10:15"),
    (8, "SMC 24V sol vlv SY5120", "SMC SY5120 5-Port Solenoid Valve 24V DC", "Valve", 4, "Unused Spare", "Emergency Borrow", "2026-12-17 18:45"),
    (9, "FAG 6205 2ZR ball bearing", "FAG 6205-2ZR Deep Groove Ball Bearing", "Bearing", 15, "New", "Sell", "2026-12-18 08:45"),
    (9, "Fenner PB-52 vbelt", "Fenner Poly-V / Classical Belt B-52", "Belt", 12, "New", "Sell", "2026-12-18 11:55"),
    (9, "Optibelt SPZ-1120 wedge belt", "Optibelt SPZ 1120 Narrow Wedge V-Belt", "Belt", 20, "New", "Sell", "2026-12-17 15:30"),
    (9, "Omron E2E-X5ME1 prox 24v", "Omron E2E-X5ME1 M18 Inductive Proximity Sensor 24V PNP", "Sensor", 9, "New", "Sell", "2026-12-18 12:30"),
    (10, "Delta 2HP VFD drive 3ph", "Delta VFD-EL 2HP 1.5kW 3-Phase AC Drive", "Electrical", 1, "Unused Spare", "Emergency Borrow", "2026-12-16 17:10"),
    (10, "Rotex 28 spider coupling", "KTR Rotex 28 Polyurethane Jaw Coupling Spider", "Belt", 6, "Unused Spare", "Emergency Borrow", "2026-12-17 12:00"),
    (10, "ASCO 24VDC sol valve 1/2\"", "ASCO 2/2 Brass Solenoid Valve 24V DC 1/2 Inch", "Valve", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 08:05"),
    (11, "Siemens 3RT2026 25A contactor", "Siemens Sirius 25A Power Contactor 24V DC Coil", "Electrical", 7, "New", "Sell", "2026-12-18 10:50"),
    (11, "ABB 2HP 1440rpm flange mtr", "ABB 2HP B5 Flange Mounted 3-Phase Motor", "Motor", 2, "New", "Sell", "2026-12-18 13:05"),
    (11, "MeanWell 24V 5A SMPS", "Mean Well NDR-120-24 DIN Rail Power Supply 24V 5A", "Electrical", 10, "New", "Sell", "2026-12-18 09:20"),

    # Butibori MIDC parts
    (12, "NSK 6205 DDU ball brg", "NSK 6205DDU Sealed Ball Bearing 25x52x15mm", "Bearing", 8, "Unused Spare", "Emergency Borrow", "2026-12-18 07:40"),
    (12, "Fenner B52 wedge v-belt", "Fenner B-52 Power Transmission V-Belt", "Belt", 6, "Unused Spare", "Emergency Borrow", "2026-12-17 16:05"),
    (12, "IFM M18 prox sw 24V PNP", "IFM Electronic M18 Inductive Proximity Switch 24V PNP", "Sensor", 4, "Unused Spare", "Emergency Borrow", "2026-12-18 11:15"),
    (13, "SKF 6205 ball brg box", "SKF 6205 Open Deep Groove Ball Bearing", "Bearing", 22, "New", "Sell", "2026-12-18 09:10"),
    (13, "SKF 6305-2RS1 brg", "SKF 6305-2RS1 Sealed Ball Bearing 25x62x17mm", "Bearing", 14, "New", "Sell", "2026-12-18 10:40"),
    (13, "Pix Muscle B-52 vbelt", "Pix Muscle-XS3 Classical V-Belt B52", "Belt", 16, "New", "Sell", "2026-12-18 12:00"),
    (13, "Airtac 4V210-08 sol vlv 24v", "Airtac 4V210-08 5/2 Solenoid Valve 24V DC 1/4 BSP", "Valve", 12, "New", "Sell", "2026-12-18 13:15"),
    (14, "Danfoss PT100 temp sensor", "Danfoss MBT 5250 PT100 Temperature Sensor", "Sensor", 3, "Unused Spare", "Emergency Borrow", "2026-12-17 14:15"),
    (14, "Bharat Bijlee 7.5HP mtr", "Bharat Bijlee 7.5HP 1440RPM 3-Phase Induction Motor", "Motor", 1, "Unused Spare", "Emergency Borrow", "2026-12-16 18:30"),
    (14, "L&T 40A contactor 230V", "L&T MNX-40 40A 3-Pole Contactor 230V AC", "Electrical", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 08:55"),
    (15, "Kirloskar 5HP mtr refurbd", "Kirloskar 5HP 3-Phase Squirrel Cage Motor", "Motor", 2, "Refurbished", "Sell", "2026-12-18 11:30"),
    (15, "Havells 1HP 2800rpm mtr", "Havells 1HP 2-Pole High Speed AC Motor", "Motor", 2, "Refurbished", "Sell", "2026-12-17 17:45"),
    (15, "Schneider 24V prox sens", "Schneider XS618B1PAL2 M18 Proximity Sensor 24V PNP", "Sensor", 5, "New", "Sell", "2026-12-18 12:20"),
]


def create_tables(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS nodes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            node_type TEXT NOT NULL,
            cluster TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            phone TEXT NOT NULL,
            avg_response_mins INTEGER NOT NULL,
            verified INTEGER NOT NULL DEFAULT 1
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS inventory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            node_id INTEGER NOT NULL,
            raw_name TEXT NOT NULL,
            normalized_name TEXT NOT NULL,
            category TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            condition TEXT NOT NULL,
            availability_type TEXT NOT NULL,
            last_updated TEXT NOT NULL,
            FOREIGN KEY (node_id) REFERENCES nodes(id)
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS sos_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            requester_name TEXT NOT NULL,
            requester_cluster TEXT NOT NULL,
            part_query TEXT NOT NULL,
            urgency TEXT NOT NULL,
            deal_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'OPEN',
            claimed_by_node_id INTEGER,
            pass_code TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (claimed_by_node_id) REFERENCES nodes(id)
        )
        """
    )
    conn.commit()


def init_and_seed(db_path: Path | str = DB_PATH) -> bool:
    """Create tables if needed and seed data if the nodes table is empty."""
    conn = sqlite3.connect(str(db_path))
    try:
        create_tables(conn)
        count = conn.execute("SELECT COUNT(*) FROM nodes").fetchone()[0]
        if count > 0:
            return False

        conn.executemany(
            """
            INSERT INTO nodes (name, node_type, cluster, lat, lng, phone, avg_response_mins, verified)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            NODES_DATA,
        )
        conn.executemany(
            """
            INSERT INTO inventory (node_id, raw_name, normalized_name, category, quantity, condition, availability_type, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            INVENTORY_DATA,
        )
        conn.commit()
        return True
    finally:
        conn.close()


if __name__ == "__main__":
    seeded = init_and_seed()
    print(f"Database {'seeded' if seeded else 'already initialized'} at {DB_PATH}")
