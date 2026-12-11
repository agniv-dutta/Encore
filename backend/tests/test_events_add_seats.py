"""RED tests for the admin add-seats operation."""

import pytest
from freezegun import freeze_time

from app.core.config import get_settings
from app.models import Event
from tests.helpers import auth_headers, create_event, login_user, register_user


def test_admin_add_seats_increases_total_and_available_inventory(client, admin_headers, db_session):
    event = create_event(client, admin_headers, total_seats=5)

    response = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 3},
        headers=admin_headers,
    )

    assert response.status_code == 200, response.text
    assert response.json()["total_seats"] == 8
    assert response.json()["seats_available"] == 8
    updated = db_session.get(Event, event["id"])
    assert updated.total_seats == 8
    assert updated.seats_available == 8


def test_only_admins_can_add_seats_and_failures_leave_inventory_unchanged(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=4)

    forbidden = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 2},
        headers=user_headers,
    )
    anonymous = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 2},
    )

    assert forbidden.status_code == 403
    assert anonymous.status_code == 401
    updated = db_session.get(Event, event["id"])
    assert updated.total_seats == 4
    assert updated.seats_available == 4


def test_add_seats_unknown_event_returns_404(client, admin_headers):
    response = client.post(
        "/api/events/999999/add-seats",
        json={"seats": 1},
        headers=admin_headers,
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


@pytest.mark.parametrize(
    "payload",
    [{"seats": 0}, {"seats": -1}, {"seats": 1.5}, {"seats": "abc"}, {"seats": True}, {}],
)
def test_add_seats_requires_positive_integer_and_leaves_inventory_unchanged(
    client, admin_headers, db_session, payload
):
    event = create_event(client, admin_headers, total_seats=4)

    response = client.post(
        f"/api/events/{event['id']}/add-seats",
        json=payload,
        headers=admin_headers,
    )

    assert response.status_code == 422
    assert response.json()["detail"]
    updated = db_session.get(Event, event["id"])
    assert updated.total_seats == 4
    assert updated.seats_available == 4


def test_add_seats_makes_sold_out_event_bookable_again(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=1)
    booked = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert booked.status_code == 201, booked.text

    added = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 1},
        headers=admin_headers,
    )
    assert added.status_code == 200, added.text
    assert added.json()["total_seats"] == 2
    assert added.json()["seats_available"] == 1

    second_booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert second_booking.status_code == 201, second_booking.text
    updated = db_session.get(Event, event["id"])
    assert updated.total_seats == 2
    assert updated.seats_available == 0


def test_add_seats_rejects_past_event(client, db_session):
    with freeze_time("2026-01-01 12:00:00"):
        admin_email = get_settings().admin_email
        register_user(client, admin_email, full_name="Admin")
        admin_headers = auth_headers(login_user(client, admin_email))
        event = create_event(
            client,
            admin_headers,
            starts_at="2026-01-02T12:00:00+00:00",
            total_seats=2,
        )

    with freeze_time("2026-01-03 12:00:00"):
        admin_headers = auth_headers(login_user(client, admin_email))
        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 2},
            headers=admin_headers,
        )

    assert response.status_code == 409
    assert response.json()["detail"]
    updated = db_session.get(Event, event["id"])
    assert updated.total_seats == 2
    assert updated.seats_available == 2
