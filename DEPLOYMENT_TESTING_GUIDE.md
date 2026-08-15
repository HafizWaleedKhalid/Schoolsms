# 🚀 School Management System (SchoolMS) - Deployment Testing Guide (UAT Script)

This manual testing guide provides a step-by-step workflow verification script for Client User Acceptance Testing (UAT) upon deployment.

---

## 📋 UAT Test Matrix Workflow Sequence

### Phase 1: System Configuration & Academic Setup

| Step # | Action Required | Expected System Output | Pass/Fail |
| :-: | :--- | :--- | :-: |
| **1.1** | Log in as Super Admin (`admin@school.com`) and navigate to **Settings → School Settings**. | School settings page loads cleanly displaying School Name, Logo upload field, and primary color picker. | [ ] Pass |
| **1.2** | Update School Name to "Bright Future International School", upload logo image, and click **Save Settings**. | Success toast appears. The left sidebar updates dynamically displaying "Bright Future International School". | [ ] Pass |
| **1.3** | Navigate to **Timetable / Academic Setup** and create target classes (e.g., *Class 9*, *Class 10*) and sections (*Section A*, *Section B*). | Classes and sections save cleanly in the database and appear in dropdown filters across all modules. | [ ] Pass |

---

### Phase 2: HR & Teacher Assignment

| Step # | Action Required | Expected System Output | Pass/Fail |
| :-: | :--- | :--- | :-: |
| **2.1** | Navigate to **Teachers & HR → Add Staff** (`/staff/new`). Fill in teacher details (Name: *James*, Designation: *Physics Teacher*, Salary: *50,000*). | Staff record saves successfully and appears in active staff list (`/staff`). | [ ] Pass |
| **2.2** | Assign Teacher *James* to *Class 10 - Section A* for *Physics* subject. | Timetable & class assignment updates cleanly with no scheduling conflict error. | [ ] Pass |
| **2.3** | Navigate to **Staff Payroll** (`/staff/payroll`), select month, and click **Process Monthly Salary**. | Payroll generates salary slip record. Clicking **View Slip** renders printable salary slip format. | [ ] Pass |

---

### Phase 3: Student Admission & Parent Mapping

| Step # | Action Required | Expected System Output | Pass/Fail |
| :-: | :--- | :--- | :-: |
| **3.1** | Navigate to **Admissions → New Admission Form** (`/admissions/new`). Register student *Fahed III* in *Class 10 - Section A*. | Student admission record is generated with unique Student ID and Roll Number. | [ ] Pass |
| **3.2** | Enter Parent details (Father: *Tariq Ahmed*, Phone, CNIC) during admission submission. | Parent profile is automatically created and mapped to student *Fahed III*. | [ ] Pass |
| **3.3** | Log in using Parent credentials (`parent@school.com`) and check Parent Portal (`/parent/dashboard`). | Parent dashboard correctly displays student *Fahed III* profile, attendance stats, and fee dues. | [ ] Pass |

---

### Phase 4: Fee Generation, Voucher Printing & Cash Processing

| Step # | Action Required | Expected System Output | Pass/Fail |
| :-: | :--- | :--- | :-: |
| **4.1** | Navigate to **Fees → Fee Structure** (`/fees/structure`). Define Tuition Fee (*PKR 5,000*) for *Class 10*. | Fee structure category saves and maps correctly to Class 10 students. | [ ] Pass |
| **4.2** | Navigate to **Fees Collection** (`/fees/collect`). Search for student *Fahed III* and click **Generate Voucher**. | Monthly fee voucher is generated with Tuition Fee (*5,000*) and Status marked as **Pending**. | [ ] Pass |
| **4.3** | Click **Print Receipt / Voucher** on student fee ledger. Check localized Urdu layout rendering (`.lang-urdu`). | Printable 3-copy voucher opens cleanly in print preview. Urdu subject headers render with Nastaliq font without text clipping. | [ ] Pass |
| **4.4** | Click **Collect Cash Fee**, enter payment amount (*PKR 5,000*), and submit. | Status updates immediately to **Paid**. Revenue stats on Admin Dashboard reflect updated collected fees (*+PKR 5,000*). | [ ] Pass |
