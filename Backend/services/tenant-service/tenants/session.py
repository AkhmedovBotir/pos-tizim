from __future__ import annotations

from dataclasses import dataclass

from employees.models import Employee
from tenants.models import Tenant


def effective_modules(tenant: Tenant, employee: Employee | None) -> list[str]:
    tenant_set = set(tenant.modules or [])
    if employee is None:
        return sorted(tenant_set)
    emp_set = set(employee.modules or [])
    return sorted(tenant_set & emp_set)


@dataclass
class StoreSession:
    tenant: Tenant
    actor: str  # owner | employee
    employee: Employee | None
    modules: list[str]
