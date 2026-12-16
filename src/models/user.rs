use std::fmt;
use std::str::FromStr;

use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    #[default]
    pub role: Role,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl User {
    pub fn can_access(&self, permission: Permission) -> bool {
        self.role.allows(permission)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Admin,
    Analyst,
    Viewer,
    Editor,
    Staff,
}

impl Role {
    pub const ALL: [Self; 5] = [Self::Admin, Self::Analyst, Self::Viewer, Self::Editor, Self::Staff];

    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Admin => "admin",
            Self::Analyst => "analyst",
            Self::Viewer => "viewer",
            Self::Editor => "editor",
            Self::Staff => "staff",
        }
    }

    pub const fn label(self) -> &'static str {
        match self {
            Self::Admin => "Admin",
            Self::Analyst => "Analis",
            Self::Viewer => "Pemantau",
            Self::Editor => "Editor",
            Self::Staff => "Staf",
        }
    }

    pub const fn permissions(self) -> &'static [Permission] {
        match self {
            Self::Admin => &[
                Permission::AnalyticsView,
                Permission::AnalyticsExport,
                Permission::UsersManage,
                Permission::NewsManage,
                Permission::SeasonsManage,
            ],
            Self::Analyst => &[Permission::AnalyticsView, Permission::AnalyticsExport],
            Self::Viewer => &[Permission::AnalyticsView],
            Self::Editor => &[Permission::NewsManage, Permission::SeasonsManage],
            Self::Staff => &[],
        }
    }

    pub fn allows(self, permission: Permission) -> bool {
        self.permissions().contains(&permission)
    }
}

impl fmt::Display for Role {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for Role {
    type Err = String;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        Self::ALL
            .into_iter()
            .find(|role| role.as_str() == value.trim().to_lowercase())
            .ok_or_else(|| format!("unknown role `{value}` (expected admin, analyst, viewer, editor or staff)"))
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Permission {
    AnalyticsView,
    AnalyticsExport,
    UsersManage,
    NewsManage,
    SeasonsManage,
}

impl Permission {
    pub const fn name(self) -> &'static str {
        match self {
            Self::AnalyticsView => "analytics.view",
            Self::AnalyticsExport => "analytics.export",
            Self::UsersManage => "users.manage",
            Self::NewsManage => "news.manage",
            Self::SeasonsManage => "seasons.manage",
        }
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
            role: Role::Staff,
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }

    pub fn admin(self) -> Self {
        self.state(|user, _| user.role(Role::Admin))
    }

    pub fn analyst(self) -> Self {
        self.state(|user, _| user.role(Role::Analyst))
    }

    pub fn viewer(self) -> Self {
        self.state(|user, _| user.role(Role::Viewer))
    }

    pub fn editor(self) -> Self {
        self.state(|user, _| user.role(Role::Editor))
    }

    pub fn staff(self) -> Self {
        self.state(|user, _| user.role(Role::Staff))
    }
}
