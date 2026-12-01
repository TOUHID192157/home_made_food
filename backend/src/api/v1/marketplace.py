from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import and_, exists, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from src.api.dependencies import get_current_user, require_roles
from src.db.models import (AppCartItem, AppCustomerProfile, AppDietPreferences, AppFavorite,
                           AppGroceryListItem, AppOrder, AppOrderItem, AppOrderParticipant, MealIngredient,
                           AppSubscription, GroceryProduct, Meal, User)
from src.db.session import get_db

router = APIRouter()


class CartInput(BaseModel):
    kind: str
    item_id: str
    quantity: int = Field(default=1, ge=1, le=99)
    customization: dict = Field(default_factory=dict)


class QuantityInput(BaseModel):
    quantity: int = Field(ge=1, le=99)


class GroceryInput(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    quantity: float = Field(gt=0, le=10000)
    unit: str = Field(min_length=1, max_length=48)
    checked: bool = False


class CheckoutInput(BaseModel):
    payment_method: str = Field(default="demo_card", max_length=32)
    address: str = Field(default="", max_length=1000)
    promo_code: str | None = Field(default=None, max_length=32)
    items: list[CartInput] | None = None


class MealWrite(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    category: str
    price: float = Field(gt=0, le=100000)
    visibility: str = "draft"
    description: str = Field(default="", max_length=500)
    allergens: str = Field(default="None declared", max_length=500)
    ingredients: list[str] = Field(default_factory=list, max_length=50)


class GroceryWrite(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str
    price: float = Field(gt=0, le=100000)
    unit: str = Field(min_length=1, max_length=48)
    inventory_quantity: int = Field(ge=0, le=100000)
    visibility: str = "draft"


class OrderStatusInput(BaseModel):
    status: str


class ProfileInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(max_length=40)
    address: str = Field(max_length=2000)


class DietInput(BaseModel):
    preference: str = Field(min_length=1, max_length=80)
    allergies: str = Field(max_length=2000)
    excluded: str = Field(max_length=2000)
    budget: float = Field(ge=0, le=1000000)
    servings: int = Field(ge=1, le=20)


class SubscriptionInput(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    days: str = Field(min_length=1, max_length=120)
    price: float = Field(ge=0, le=100000)
    status: str = "active"


class AccountStatusInput(BaseModel):
    status: str = Field(pattern="^(active|suspended)$")


def _resolve_item(db: Session, kind: str, slug: str):
    if kind == "meal":
        row = db.scalar(select(Meal).where(Meal.slug == slug, Meal.visibility == "published"))
        if row is None:
            raise HTTPException(404, "Meal is unavailable")
        return row
    if kind == "grocery":
        row = db.scalar(select(GroceryProduct).where(GroceryProduct.slug == slug, GroceryProduct.visibility == "published"))
        if row is None or row.stock_status == "Unavailable":
            raise HTTPException(404, "Grocery product is unavailable")
        return row
    raise HTTPException(422, "Item kind must be meal or grocery")


@router.get("/chef/meals")
def chef_meals(user: User = Depends(require_roles("chef")), db: Session = Depends(get_db)):
    rows = db.scalars(select(Meal).where(Meal.app_chef_id == user.id).order_by(Meal.title)).all()
    return [{"id": row.slug, "name": row.title, "category": row.category, "price": float(row.price), "status": "Paused" if row.visibility == "hidden" else row.visibility.title(), "description": row.description, "allergens": row.allergens, "ingredients": [item.name for item in row.ingredients]} for row in rows]


@router.post("/chef/meals", status_code=201)
def create_meal(payload: MealWrite, user: User = Depends(require_roles("chef")), db: Session = Depends(get_db)):
    if payload.category not in {"Comfort food", "Vegetarian", "Rice dishes"}: raise HTTPException(422, "Choose an approved meal category")
    slug = f"{payload.title.lower().replace(' ', '-')[:80]}-{uuid4().hex[:8]}"
    row = Meal(id=uuid4(), slug=slug, title=payload.title.strip(), chef=user.name, price=payload.price, rating=0,
        image_url="https://placehold.co/800x600?text=Homemade+meal", tag="Homemade", description=payload.description.strip() or "Freshly prepared by your local home chef.", calories=0, protein=0, allergens=payload.allergens.strip() or "None declared", category=payload.category,
        dietary=[], availability="Available now", nearby=True, visibility="published" if payload.visibility.lower() == "published" else "draft",
        app_chef_id=user.id, serves=1, preparation_minutes=30, photo_urls=[], spice_customizable=False, oil_customizable=False,
        daily_capacity=10)
    db.add(row); db.flush()
    for index, name in enumerate(dict.fromkeys(item.strip() for item in payload.ingredients if item.strip())):
        db.add(MealIngredient(meal_id=row.id, sort_order=index, name=name, quantity=1, unit="serving"))
    db.commit()
    return {"id": row.slug, "name": row.title, "category": row.category, "price": float(row.price), "status": row.visibility.title(), "description": row.description, "allergens": row.allergens, "ingredients": [item.name for item in row.ingredients]}


@router.patch("/chef/meals/{slug}")
def update_meal(slug: str, payload: MealWrite, user: User = Depends(require_roles("chef")), db: Session = Depends(get_db)):
    row = db.scalar(select(Meal).where(Meal.slug == slug, Meal.app_chef_id == user.id))
    if row is None: raise HTTPException(404, "Meal not found")
    if payload.category not in {"Comfort food", "Vegetarian", "Rice dishes"}: raise HTTPException(422, "Choose an approved meal category")
    row.title = payload.title.strip(); row.category = payload.category; row.price = payload.price
    row.description=payload.description.strip() or row.description; row.allergens=payload.allergens.strip() or row.allergens
    row.visibility = "published" if payload.visibility.lower() == "published" else ("hidden" if payload.visibility.lower() == "paused" else "draft")
    db.query(MealIngredient).filter(MealIngredient.meal_id == row.id).delete(synchronize_session=False)
    for index, name in enumerate(dict.fromkeys(item.strip() for item in payload.ingredients if item.strip())):
        db.add(MealIngredient(meal_id=row.id, sort_order=index, name=name, quantity=1, unit="serving"))
    db.commit(); return {"id": row.slug, "name": row.title, "category": row.category, "price": float(row.price), "status": "Paused" if row.visibility == "hidden" else row.visibility.title(), "description": row.description, "allergens": row.allergens, "ingredients": [item.name for item in row.ingredients]}


@router.delete("/chef/meals/{slug}", status_code=204)
def delete_meal(slug: str, user: User = Depends(require_roles("chef")), db: Session = Depends(get_db)):
    row = db.scalar(select(Meal).where(Meal.slug == slug, Meal.app_chef_id == user.id))
    if row is None: raise HTTPException(404, "Meal not found")
    db.delete(row)
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "This meal is in a cart or order and cannot be deleted") from None


@router.get("/supplier/products")
def supplier_products(user: User = Depends(require_roles("supplier")), db: Session = Depends(get_db)):
    rows = db.scalars(select(GroceryProduct).where(GroceryProduct.app_supplier_user_id == user.id).order_by(GroceryProduct.name)).all()
    return [{"id": row.slug, "name": row.name, "category": row.category, "price": float(row.price), "unit": row.unit, "quantity": row.inventory_quantity, "status": row.visibility.title()} for row in rows]


@router.post("/supplier/products", status_code=201)
def create_product(payload: GroceryWrite, user: User = Depends(require_roles("supplier")), db: Session = Depends(get_db)):
    allowed = {"Meat & Poultry", "Fish & Seafood", "Grains & Flour", "Pulses & Beans", "Fresh Produce", "Dairy & Eggs", "Oils & Pantry", "Spices"}
    if payload.category not in allowed: raise HTTPException(422, "Choose an approved grocery category")
    slug = f"{payload.name.lower().replace(' ', '-')[:80]}-{uuid4().hex[:8]}"
    row = GroceryProduct(id=uuid4(), slug=slug, name=payload.name.strip(), unit=payload.unit, price=payload.price,
        stock_status="Unavailable" if payload.inventory_quantity == 0 else "In stock", category=payload.category,
        image_url="https://placehold.co/800x600?text=Fresh+groceries", supplier=user.name, nutrition_note="See package for ingredient and nutrition details.", visibility="published" if payload.visibility.lower() == "published" else "draft",
        inventory_quantity=payload.inventory_quantity, low_stock_threshold=5, app_supplier_user_id=user.id)
    db.add(row); db.commit()
    return {"id": row.slug, "name": row.name, "category": row.category, "price": float(row.price), "unit": row.unit, "quantity": row.inventory_quantity, "status": row.visibility.title()}


@router.patch("/supplier/products/{slug}")
def update_product(slug: str, payload: GroceryWrite, user: User = Depends(require_roles("supplier")), db: Session = Depends(get_db)):
    row = db.scalar(select(GroceryProduct).where(GroceryProduct.slug == slug, GroceryProduct.app_supplier_user_id == user.id))
    if row is None: raise HTTPException(404, "Product not found")
    if payload.category not in {"Meat & Poultry", "Fish & Seafood", "Grains & Flour", "Pulses & Beans", "Fresh Produce", "Dairy & Eggs", "Oils & Pantry", "Spices"}: raise HTTPException(422, "Choose an approved grocery category")
    row.name=payload.name.strip(); row.category=payload.category; row.price=payload.price; row.unit=payload.unit
    row.inventory_quantity=payload.inventory_quantity; row.stock_status="Unavailable" if payload.inventory_quantity == 0 else "In stock"
    row.visibility="published" if payload.visibility.lower() == "published" else "draft"
    db.commit(); return {"id": row.slug, "name": row.name, "category": row.category, "price": float(row.price), "unit": row.unit, "quantity": row.inventory_quantity, "status": row.visibility.title()}


@router.delete("/supplier/products/{slug}", status_code=204)
def delete_product(slug: str, user: User = Depends(require_roles("supplier")), db: Session = Depends(get_db)):
    row = db.scalar(select(GroceryProduct).where(GroceryProduct.slug == slug, GroceryProduct.app_supplier_user_id == user.id))
    if row is None: raise HTTPException(404, "Product not found")
    db.delete(row)
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "This product is in a cart or order and cannot be deleted") from None


@router.get("/partner/orders")
def partner_orders(user: User = Depends(require_roles("chef", "supplier", "delivery", "admin")), db: Session = Depends(get_db)):
    query = select(AppOrder, User.name).join(User, User.id == AppOrder.customer_id).options(selectinload(AppOrder.items).selectinload(AppOrderItem.meal), selectinload(AppOrder.participants)).order_by(AppOrder.created_at.desc())
    if user.role == "admin":
        pass
    elif user.role == "delivery":
        assigned = exists(select(AppOrderParticipant.order_id).where(AppOrderParticipant.order_id == AppOrder.id, AppOrderParticipant.user_id == user.id, AppOrderParticipant.role == "delivery"))
        unassigned = ~exists(select(AppOrderParticipant.order_id).where(AppOrderParticipant.order_id == AppOrder.id, AppOrderParticipant.role == "delivery"))
        query = query.outerjoin(AppOrderParticipant, AppOrderParticipant.order_id == AppOrder.id).where(or_(and_(AppOrder.status == "ready_for_pickup", unassigned), and_(assigned, AppOrder.status.in_(["out_for_delivery", "delivered"]))))
    else:
        query = query.join(AppOrderParticipant, AppOrderParticipant.order_id == AppOrder.id).where(AppOrderParticipant.user_id == user.id, AppOrderParticipant.role == user.role)
    rows = db.execute(query).unique().all()
    def title_status(status: str) -> str:
        return {"placed": "New", "accepted": "Accepted", "preparing": "Preparing", "ready_for_pickup": "Ready for pickup", "out_for_delivery": "Out for delivery", "delivered": "Delivered", "cancelled": "Cancelled"}.get(status, status.title())
    result = []
    for order, customer in rows:
        order_items = order.items
        if user.role == "chef":
            order_items = [item for item in order_items if item.meal is not None and item.meal.app_chef_id == user.id]
        elif user.role == "supplier":
            order_items = [item for item in order_items if item.item_type == "grocery" and item.grocery_product_id is not None]
        if not order_items:
            continue
        total = sum((Decimal(str(item.line_total)) for item in order_items), Decimal("0"))
        result.append({"id": order.order_number, "customer": customer, "partner": user.name,
            "item": ", ".join(i.name_snapshot for i in order_items), "quantity": sum(i.quantity for i in order_items),
            "total": float(total), "time": order.created_at.strftime("%Y-%m-%d %H:%M"),
            "status": title_status(order.status), "items": [{"name": i.name_snapshot, "quantity": i.quantity,
                "unitPrice": float(i.unit_price), "total": float(i.line_total), "customization": i.customization or {}} for i in order_items],
            "deliveryAddress": (order.address_snapshot or {}).get("address", ""),
            "paymentMethod": order.payment_method, "paymentStatus": order.payment_status})
    return result


@router.patch("/partner/orders/{order_number}")
def update_partner_order(order_number: str, payload: OrderStatusInput,
                         user: User = Depends(require_roles("chef", "supplier", "delivery", "admin")), db: Session = Depends(get_db)):
    order = db.scalar(select(AppOrder).where(AppOrder.order_number == order_number).options(selectinload(AppOrder.participants)))
    if order is None: raise HTTPException(404, "Order not found")
    requested = payload.status.lower().replace(" ", "_")
    allowed_transitions = {
        "placed": {"accepted", "cancelled"}, "accepted": {"preparing", "cancelled"},
        "preparing": {"ready_for_pickup", "cancelled"}, "ready_for_pickup": {"out_for_delivery"},
        "out_for_delivery": {"delivered"},
    }
    if requested not in allowed_transitions.get(order.status, set()): raise HTTPException(409, "This order cannot move to that status")
    if user.role == "admin":
        pass
    elif user.role == "delivery":
        if requested not in {"out_for_delivery", "delivered"}: raise HTTPException(403, "Delivery partners can only claim or deliver ready orders")
        if order.status == "ready_for_pickup": order.participants.append(AppOrderParticipant(user_id=user.id, role="delivery"))
        elif not any(p.user_id == user.id and p.role == "delivery" for p in order.participants): raise HTTPException(403, "This order belongs to another delivery partner")
    elif not any(p.user_id == user.id and p.role == user.role for p in order.participants):
        raise HTTPException(403, "This order is not assigned to your account")
    order.status = requested
    db.commit()
    return {"id": order.order_number, "status": requested}


def _cart_json(row: AppCartItem) -> dict:
    meal = row.meal if row.item_type == "meal" else None
    product = row.product if row.item_type == "grocery" else None
    price = Decimal(str(meal.price if meal else product.price))
    if meal and (row.customization or {}).get("substitution"):
        price += Decimal("1.50")
    return {"id": f"{row.item_type}:{meal.slug if meal else product.slug}", "kind": row.item_type,
            "name": meal.title if meal else product.name, "price": float(price),
            "unit": "serving" if meal else product.unit, "quantity": row.quantity,
            "chef": meal.chef if meal else None, "customization": row.customization or {}}


@router.get("/marketplace/cart")
def get_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AppCartItem).options(selectinload(AppCartItem.meal), selectinload(AppCartItem.product)).where(AppCartItem.user_id == user.id).order_by(AppCartItem.created_at)).all()
    return [_cart_json(row) for row in rows]


@router.put("/marketplace/cart")
def replace_cart(items: list[CartInput], user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if len(items) > 100: raise HTTPException(422, "Cart is too large")
    resolved = []
    for payload in items:
        item = _resolve_item(db, payload.kind, payload.item_id)
        resolved.append((payload, item))
    db.query(AppCartItem).filter(AppCartItem.user_id == user.id).delete(synchronize_session=False)
    for payload, item in resolved:
        db.add(AppCartItem(id=uuid4(), user_id=user.id, item_type=payload.kind, quantity=payload.quantity,
            meal_id=item.id if payload.kind == "meal" else None,
            grocery_product_id=item.id if payload.kind == "grocery" else None,
            customization=payload.customization))
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "Cart contains duplicate items") from None
    return get_cart(user, db)


@router.post("/marketplace/cart", status_code=200)
def add_cart(payload: CartInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = _resolve_item(db, payload.kind, payload.item_id)
    target = {"meal_id": item.id if payload.kind == "meal" else None,
              "grocery_product_id": item.id if payload.kind == "grocery" else None}
    row = db.scalar(select(AppCartItem).where(AppCartItem.user_id == user.id, AppCartItem.item_type == payload.kind,
        AppCartItem.meal_id == target["meal_id"] if payload.kind == "meal" else AppCartItem.grocery_product_id == target["grocery_product_id"]))
    if row:
        row.quantity = min(99, row.quantity + payload.quantity)
        row.customization = payload.customization or row.customization
    else:
        row = AppCartItem(id=uuid4(), user_id=user.id, item_type=payload.kind, quantity=payload.quantity,
                          customization=payload.customization, **target)
        db.add(row)
    db.commit()
    db.refresh(row)
    db.refresh(item)
    return _cart_json(row)


@router.patch("/marketplace/cart/{kind}/{slug}")
def update_cart(kind: str, slug: str, payload: QuantityInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = _resolve_item(db, kind, slug)
    attr = "meal_id" if kind == "meal" else "grocery_product_id"
    row = db.scalar(select(AppCartItem).where(AppCartItem.user_id == user.id, getattr(AppCartItem, attr) == item.id))
    if row is None: raise HTTPException(404, "Cart item not found")
    row.quantity = payload.quantity
    db.commit()
    db.refresh(row)
    return {"quantity": row.quantity}


@router.delete("/marketplace/cart/{kind}/{slug}", status_code=204)
def delete_cart(kind: str, slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = _resolve_item(db, kind, slug)
    attr = "meal_id" if kind == "meal" else "grocery_product_id"
    row = db.scalar(select(AppCartItem).where(AppCartItem.user_id == user.id, getattr(AppCartItem, attr) == item.id))
    if row:
        db.delete(row); db.commit()


@router.get("/marketplace/grocery-list")
def get_grocery_list(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AppGroceryListItem).where(AppGroceryListItem.user_id == user.id).order_by(AppGroceryListItem.created_at)).all()
    return [{"id": str(r.id), "name": r.name, "quantity": float(r.quantity), "unit": r.unit, "checked": r.checked} for r in rows]


@router.put("/marketplace/grocery-list")
def replace_grocery_list(items: list[GroceryInput], user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if len(items) > 500: raise HTTPException(422, "Grocery list is too long")
    db.query(AppGroceryListItem).filter(AppGroceryListItem.user_id == user.id).delete(synchronize_session=False)
    for item in items:
        db.add(AppGroceryListItem(id=uuid4(), user_id=user.id, name=item.name.strip(), quantity=item.quantity, unit=item.unit.strip(), checked=item.checked))
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "Remove duplicate grocery items before saving") from None
    return get_grocery_list(user, db)


@router.get("/marketplace/orders")
def get_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AppOrder).options(selectinload(AppOrder.items)).where(AppOrder.customer_id == user.id).order_by(AppOrder.created_at.desc())).all()
    return [{"id": r.order_number, "item": r.items[0].name_snapshot if r.items else "Order", "details": f"{len(r.items)} items", "total": float(r.total), "date": r.created_at.isoformat(), "status": r.status, "kind": r.items[0].item_type if r.items else "meal"} for r in rows]


@router.post("/marketplace/orders", status_code=201)
def checkout(payload: CheckoutInput, user: User = Depends(require_roles("customer")), db: Session = Depends(get_db)):
    payment_method = {"demo card": "demo_card", "cash on delivery": "cash_on_delivery"}.get(payload.payment_method.strip().lower(), payload.payment_method.strip().lower())
    if payment_method not in {"demo_card", "cash_on_delivery"}: raise HTTPException(422, "Choose demo card or cash on delivery")
    profile = db.get(AppCustomerProfile, user.id)
    delivery_address = payload.address.strip() or (profile.address.strip() if profile and profile.address.strip() else "North Campus Hall")
    if payload.items is not None:
        if len(payload.items) > 100: raise HTTPException(422, "Cart is too large")
        resolved = []
        identities = set()
        for line in payload.items:
            item = _resolve_item(db, line.kind, line.item_id)
            identity = (line.kind, item.id)
            if identity in identities: raise HTTPException(422, "Cart contains duplicate items")
            identities.add(identity)
            resolved.append((line, item))
        db.query(AppCartItem).filter(AppCartItem.user_id == user.id).delete(synchronize_session=False)
        for line, item in resolved:
            db.add(AppCartItem(id=uuid4(), user_id=user.id, item_type=line.kind, quantity=line.quantity,
                meal_id=item.id if line.kind == "meal" else None,
                grocery_product_id=item.id if line.kind == "grocery" else None,
                customization=line.customization))
        db.flush()
    rows = db.scalars(select(AppCartItem).options(selectinload(AppCartItem.meal), selectinload(AppCartItem.product)).where(AppCartItem.user_id == user.id).with_for_update()).all()
    if not rows: raise HTTPException(400, "Your cart is empty")
    subtotal = Decimal("0.00")
    lines = []
    participants = set()
    for row in rows:
        item = row.meal if row.item_type == "meal" else row.product
        if row.item_type == "grocery":
            item = db.scalar(select(GroceryProduct).where(GroceryProduct.id == row.grocery_product_id).with_for_update())
        if item is None or item.visibility != "published": raise HTTPException(409, "An item in your cart is no longer available")
        if row.item_type == "grocery" and item.inventory_quantity < row.quantity: raise HTTPException(409, f"Not enough stock for {item.name}")
        base = Decimal(str(item.price))
        if row.item_type == "meal" and (row.customization or {}).get("substitution"): base += Decimal("1.50")
        subtotal += base * row.quantity
        lines.append((row, item, base))
        owner_id = getattr(item, "app_chef_id" if row.item_type == "meal" else "app_supplier_user_id", None)
        if owner_id: participants.add((owner_id, "chef" if row.item_type == "meal" else "supplier"))
    delivery = Decimal("2.50")
    service = Decimal("0.80")
    discount = min(Decimal("2.00"), subtotal) if (payload.promo_code or "").strip().upper() == "WELCOME10" else Decimal("0.00")
    order = AppOrder(id=uuid4(), order_number=f"HMF-{datetime.now(timezone.utc):%y%m%d}-{uuid4().hex[:6].upper()}", customer_id=user.id,
        status="placed", payment_method=payment_method, payment_status="simulated",
        address_snapshot={"address": delivery_address}, subtotal=subtotal, delivery_fee=delivery,
        service_fee=service, discount=discount, total=subtotal + delivery + service - discount)
    db.add(order); db.flush()
    for row, item, price in lines:
        db.add(AppOrderItem(id=uuid4(), order_id=order.id, item_type=row.item_type,
            meal_id=item.id if row.item_type == "meal" else None,
            grocery_product_id=item.id if row.item_type == "grocery" else None,
            name_snapshot=item.title if row.item_type == "meal" else item.name, quantity=row.quantity,
            unit_price=price, line_total=price * row.quantity, customization=row.customization or {}))
        if row.item_type == "grocery":
            item.inventory_quantity -= row.quantity
            item.stock_status = "Unavailable" if item.inventory_quantity <= 0 else "In stock"
    for participant_id, role in participants:
        db.add(AppOrderParticipant(order_id=order.id, user_id=participant_id, role=role))
    db.query(AppCartItem).filter(AppCartItem.user_id == user.id).delete(synchronize_session=False)
    db.commit()
    return {"id": order.order_number, "total": float(order.total), "status": order.status}


@router.get("/marketplace/favorites")
def get_favorites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Meal.slug).join(AppFavorite, AppFavorite.meal_id == Meal.id).where(AppFavorite.user_id == user.id)).all()


@router.put("/marketplace/favorites/{slug}", status_code=204)
def favorite(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    meal = _resolve_item(db, "meal", slug)
    entry = db.get(AppFavorite, (user.id, meal.id))
    if entry: db.delete(entry)
    else: db.add(AppFavorite(user_id=user.id, meal_id=meal.id))
    db.commit()


@router.get("/marketplace/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.get(AppCustomerProfile, user.id)
    return {"name": user.name, "email": user.email, "phone": profile.phone if profile else "", "address": profile.address if profile else ""}


@router.put("/marketplace/profile")
def save_profile(payload: ProfileInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.name = payload.name.strip(); user.email = str(payload.email).lower()
    profile = db.get(AppCustomerProfile, user.id)
    if profile is None:
        profile = AppCustomerProfile(user_id=user.id, phone=payload.phone.strip(), address=payload.address.strip()); db.add(profile)
    else:
        profile.phone = payload.phone.strip(); profile.address = payload.address.strip()
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "That email address is already in use") from None
    return {"name": user.name, "email": user.email, "phone": profile.phone, "address": profile.address}


@router.get("/marketplace/diet-preferences")
def get_diet_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(AppDietPreferences, user.id)
    if row is None: return {"preference": "Balanced", "allergies": "", "excluded": "", "budget": 0, "servings": 1}
    return {"preference": row.preference, "allergies": row.allergies, "excluded": row.excluded_ingredients, "budget": float(row.budget), "servings": row.servings}


@router.put("/marketplace/diet-preferences")
def save_diet_preferences(payload: DietInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(AppDietPreferences, user.id)
    if row is None:
        row = AppDietPreferences(user_id=user.id, preference=payload.preference, allergies=payload.allergies, excluded_ingredients=payload.excluded, budget=payload.budget, servings=payload.servings); db.add(row)
    else:
        row.preference=payload.preference; row.allergies=payload.allergies; row.excluded_ingredients=payload.excluded; row.budget=payload.budget; row.servings=payload.servings
    db.commit()
    return get_diet_preferences(user, db)


@router.get("/marketplace/subscriptions")
def get_subscriptions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AppSubscription).where(AppSubscription.user_id == user.id).order_by(AppSubscription.created_at.desc())).all()
    return [{"id": str(r.id), "title": r.title, "days": r.days, "status": r.status.title(), "price": float(r.price)} for r in rows]


@router.post("/marketplace/subscriptions", status_code=201)
def create_subscription(payload: SubscriptionInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = AppSubscription(user_id=user.id, title=payload.title, days=payload.days, status="active", price=payload.price)
    db.add(row); db.commit(); db.refresh(row)
    return {"id": str(row.id), "title": row.title, "days": row.days, "status": row.status.title(), "price": float(row.price)}


@router.patch("/marketplace/subscriptions/{subscription_id}")
def update_subscription(subscription_id: UUID, payload: SubscriptionInput, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(AppSubscription).where(AppSubscription.id == subscription_id, AppSubscription.user_id == user.id))
    if row is None: raise HTTPException(404, "Subscription not found")
    if payload.status.lower() not in {"active", "paused", "cancelled"}: raise HTTPException(422, "Invalid subscription status")
    row.status=payload.status.lower(); row.title=payload.title; row.days=payload.days; row.price=payload.price
    db.commit(); return {"id": str(row.id), "title": row.title, "days": row.days, "status": row.status.title(), "price": float(row.price)}


@router.delete("/marketplace/subscriptions/{subscription_id}", status_code=204)
def delete_subscription(subscription_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(AppSubscription).where(AppSubscription.id == subscription_id, AppSubscription.user_id == user.id))
    if row is None: raise HTTPException(404, "Subscription not found")
    db.delete(row); db.commit()


@router.get("/admin/users")
def admin_users(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = db.scalars(select(User).order_by(User.created_at.desc())).all()
    labels = {"customer": "Customer", "chef": "Chef", "supplier": "Supplier", "delivery": "Delivery", "admin": "Administrator"}
    return [{"id": str(row.id), "name": row.name, "email": row.email, "role": labels.get(row.role, row.role.title()), "status": row.status.title()} for row in rows]


@router.patch("/admin/users/{account_id}")
def admin_update_user(account_id: UUID, payload: AccountStatusInput,
                      user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    account = db.get(User, account_id)
    if account is None: raise HTTPException(404, "Account not found")
    if account.id == user.id and payload.status == "suspended": raise HTTPException(409, "You cannot suspend your own administrator account")
    account.status = payload.status
    db.commit()
    labels = {"customer": "Customer", "chef": "Chef", "supplier": "Supplier", "delivery": "Delivery", "admin": "Administrator"}
    return {"id": str(account.id), "name": account.name, "email": account.email, "role": labels.get(account.role, account.role.title()), "status": account.status.title()}



