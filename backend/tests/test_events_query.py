"""Tests for upcoming-events listing, pagination and search filters."""

from datetime import UTC, datetime, timedelta

import pytest
from freezegun import freeze_time

from app.core.config import get_settings
from tests.helpers import (
    auth_headers,
    create_event,
    login_user,
    register_user,
)

FROZEN_NOW = "2026-05-01 12:00:00"
FROZEN_LATER = "2026-05-03 12:00:00"


@pytest.fixture()
def admin_email(client):
    """Register the configured admin, but log in only inside a frozen clock."""
    email = get_settings().admin_email
    register_user(client, email, full_name="Admin")
    return email


def _admin_headers(client, email) -> dict[str, str]:
    # Tokens carry iat/exp, so they must be minted while the fake clock is active.
    return auth_headers(login_user(client, email))


def _at(base: str, days: int) -> str:
    with freeze_time(base):
        return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def test_list_requires_authentication(client):
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401


@freeze_time(FROZEN_NOW)
def _seed_three_events(client, admin_headers):
    return [
        create_event(client, admin_headers, code="EVT-A", starts_at=_at(FROZEN_NOW, 1)),
        create_event(client, admin_headers, code="EVT-B", starts_at=_at(FROZEN_NOW, 2)),
        create_event(client, admin_headers, code="EVT-C", starts_at=_at(FROZEN_NOW, 3)),
    ]


@freeze_time(FROZEN_NOW)
def test_list_returns_only_upcoming_events_ordered_ascending(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_three_events(client, headers)

    with freeze_time(FROZEN_LATER):
        later_headers = _admin_headers(client, admin_email)
        response = client.get("/api/events", headers=later_headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert [event["code"] for event in body["items"]] == ["EVT-C"]
    assert body["total"] == 1


@freeze_time(FROZEN_NOW)
def test_list_is_ordered_by_start_time(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_three_events(client, headers)

    response = client.get("/api/events", headers=headers)

    assert response.status_code == 200
    assert [event["code"] for event in response.json()["items"]] == [
        "EVT-A",
        "EVT-B",
        "EVT-C",
    ]


@freeze_time(FROZEN_NOW)
def test_list_pagination_and_total_count(client, admin_email):
    headers = _admin_headers(client, admin_email)
    for index in range(12):
        create_event(
            client,
            headers,
            code=f"EVT-PAGE-{index}",
            starts_at=_at(FROZEN_NOW, index + 1),
        )

    first = client.get("/api/events", params={"page": 1, "page_size": 10}, headers=headers)
    second = client.get("/api/events", params={"page": 2, "page_size": 10}, headers=headers)

    assert first.status_code == 200
    assert first.json()["total"] == 12
    assert len(first.json()["items"]) == 10
    assert first.json()["page"] == 1
    assert first.json()["page_size"] == 10
    assert len(second.json()["items"]) == 2


@freeze_time(FROZEN_NOW)
def test_list_invalid_pagination_is_422(client, admin_email):
    headers = _admin_headers(client, admin_email)

    assert client.get("/api/events", params={"page": 0}, headers=headers).status_code == 422
    assert client.get("/api/events", params={"page_size": 101}, headers=headers).status_code == 422


@freeze_time(FROZEN_NOW)
def _seed_search_catalogue(client, admin_headers):
    create_event(
        client,
        admin_headers,
        code="EVT-JAZZ",
        name="Late Night Jazz",
        venue="Blue Note",
        category="concert",
        ticket_price="40.00",
        starts_at=_at(FROZEN_NOW, 2),
    )
    create_event(
        client,
        admin_headers,
        code="EVT-ROCK",
        name="Rock Legends",
        venue="Blue Note",
        category="concert",
        ticket_price="80.00",
        starts_at=_at(FROZEN_NOW, 4),
    )
    create_event(
        client,
        admin_headers,
        code="EVT-PYCON",
        name="PyCon Europe",
        venue="Convention Centre",
        category="conference",
        ticket_price="120.00",
        starts_at=_at(FROZEN_NOW, 6),
    )
    create_event(
        client,
        admin_headers,
        code="EVT-DERBY",
        name="City Derby",
        venue="Stadium",
        category="sports",
        ticket_price="30.00",
        starts_at=_at(FROZEN_NOW, 8),
    )


@freeze_time(FROZEN_NOW)
def test_search_by_name_is_case_insensitive(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_search_catalogue(client, headers)

    response = client.get("/api/events/search", params={"q": "jazz"}, headers=headers)

    assert response.status_code == 200, response.text
    assert [event["code"] for event in response.json()["items"]] == ["EVT-JAZZ"]


@freeze_time(FROZEN_NOW)
def test_search_each_filter_works_alone(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_search_catalogue(client, headers)

    by_venue = client.get("/api/events/search", params={"venue": "blue note"}, headers=headers)
    by_category = client.get(
        "/api/events/search", params={"category": "conference"}, headers=headers
    )
    by_price = client.get("/api/events/search", params={"min_price": "75.00"}, headers=headers)

    assert [e["code"] for e in by_venue.json()["items"]] == ["EVT-JAZZ", "EVT-ROCK"]
    assert [e["code"] for e in by_category.json()["items"]] == ["EVT-PYCON"]
    assert [e["code"] for e in by_price.json()["items"]] == ["EVT-ROCK", "EVT-PYCON"]


@freeze_time(FROZEN_NOW)
def test_search_combines_filters_and_date_range(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_search_catalogue(client, headers)

    response = client.get(
        "/api/events/search",
        params={
            "venue": "Blue Note",
            "category": "concert",
            "max_price": "50.00",
            "date_from": _at(FROZEN_NOW, 1),
            "date_to": _at(FROZEN_NOW, 3),
        },
        headers=headers,
    )

    assert response.status_code == 200
    assert [event["code"] for event in response.json()["items"]] == ["EVT-JAZZ"]


@freeze_time(FROZEN_NOW)
def test_search_with_no_matches_returns_empty_list(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_search_catalogue(client, headers)

    response = client.get("/api/events/search", params={"q": "nothing-matches"}, headers=headers)

    assert response.status_code == 200
    assert response.json()["items"] == []


@freeze_time(FROZEN_NOW)
def test_search_invalid_ranges_are_422(client, admin_email):
    headers = _admin_headers(client, admin_email)

    bad_price = client.get(
        "/api/events/search",
        params={"min_price": "100.00", "max_price": "10.00"},
        headers=headers,
    )
    bad_dates = client.get(
        "/api/events/search",
        params={
            "date_from": _at(FROZEN_NOW, 5),
            "date_to": _at(FROZEN_NOW, 1),
        },
        headers=headers,
    )

    assert bad_price.status_code == 422
    assert bad_dates.status_code == 422
    assert isinstance(bad_price.json()["detail"], list)


@freeze_time(FROZEN_NOW)
def test_search_route_is_not_captured_by_dynamic_id_route(client, admin_email):
    headers = _admin_headers(client, admin_email)

    response = client.get("/api/events/search", headers=headers)

    assert response.status_code == 200
    assert isinstance(response.json()["items"], list)


@freeze_time(FROZEN_NOW)
def test_search_uses_paginated_envelope_and_filter_specific_totals(client, admin_email):
    headers = _admin_headers(client, admin_email)
    _seed_search_catalogue(client, headers)

    first = client.get(
        "/api/events/search",
        params={"category": "concert", "page": 1, "page_size": 1},
        headers=headers,
    )
    second = client.get(
        "/api/events/search",
        params={"category": "concert", "page": 2, "page_size": 1},
        headers=headers,
    )
    beyond = client.get(
        "/api/events/search",
        params={"category": "concert", "page": 3, "page_size": 1},
        headers=headers,
    )

    assert first.status_code == second.status_code == beyond.status_code == 200
    assert first.json()["total"] == second.json()["total"] == beyond.json()["total"] == 2
    assert first.json()["page"] == 1
    assert first.json()["page_size"] == 1
    assert len(first.json()["items"]) == len(second.json()["items"]) == 1
    assert beyond.json()["items"] == []


def test_search_rejects_invalid_pagination(client, admin_email):
    headers = _admin_headers(client, admin_email)

    assert client.get("/api/events/search", params={"page": 0}, headers=headers).status_code == 422
    assert (
        client.get("/api/events/search", params={"page_size": 101}, headers=headers).status_code
        == 422
    )
