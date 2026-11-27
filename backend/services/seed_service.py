from uuid import UUID
from sqlalchemy.orm import Session

from models.entities import Group, Network


DEFAULT_GROUPS = [
    ("Best Friends", "Closest inner circle and trusted confidants", "#635BDB", "Heart"),
    ("School Friends", "Friends from school days", "#0EA5E9", "BookOpen"),
    ("College Friends", "University and college circle", "#8B5CF6", "GraduationCap"),
    ("Office Friends", "Coworkers and workplace friends", "#28A879", "Briefcase"),
    ("Family", "Immediate family members", "#EC4899", "Home"),
    ("Relatives", "Extended family and relatives", "#F59E0B", "Users"),
    ("Business Network", "Founders, clients, mentors, and partners", "#0D9488", "Building2"),
    ("Other", "Other contacts and acquaintances", "#64748B", "Sparkles"),
]


def seed_user_defaults(db: Session, user_id: UUID) -> Network:
    for name, description, color, icon in DEFAULT_GROUPS:
        db.add(
            Group(
                user_id=user_id,
                name=name,
                description=description,
                color=color,
                icon=icon,
                is_default=True,
            )
        )

    default_network = Network(
        user_id=user_id,
        name="Personal Network",
        description="Your primary visual space for friends, family, and connections.",
        settings={
            "viewport": {"x": 0, "y": 0, "zoom": 1},
            "snapToGrid": True,
            "gridSize": 20,
            "showMinimap": True,
            "defaultNodeShape": "rounded",
        },
    )
    db.add(default_network)
    db.flush()
    return default_network
