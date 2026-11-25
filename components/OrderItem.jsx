'use client'
import Image from "next/image";
import { DotIcon, Trash2 } from "lucide-react";
import { useSelector } from "react-redux";
import Rating from "./Rating";
import { useState } from "react";
import RatingModal from "./RatingModal";
import toast from "react-hot-toast";
import { useUser } from "@/lib/auth";

const OrderItem = ({ order, onDelete }) => {

    const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '$';
    const [ratingModal, setRatingModal] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { user } = useUser();

    const { ratings } = useSelector(state => state.rating);

    const canDelete = order.status === "ORDER_PLACED" || order.status === "PROCESSING";

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this order?")) return;
        setDeleting(true);
        try {
            const userId = user?.id || 'user_prayash';
            const res = await fetch(`/api/order/delete?orderId=${order.id}&userId=${userId}`, {
                method: "DELETE",
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Order deleted");
                onDelete?.(order.id);
            } else {
                toast.error(data.message || "Failed to delete order");
            }
        } catch {
            toast.error("Something went wrong");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <>
            <tr className="text-sm">
                <td className="text-left">
                    <div className="flex flex-col gap-6">
                        {(order.orderItems || []).map((item, index) => {
                            const productImg = item.product?.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500';
                            return (
                            <div key={index} className="flex items-center gap-4">
                                <div className="w-20 aspect-square bg-slate-100 flex items-center justify-center rounded-md">
                                    <Image
                                        className="h-14 w-auto"
                                        src={productImg}
                                        alt="product_img"
                                        width={50}
                                        height={50}
                                    />
                                </div>
                                <div className="flex flex-col justify-center text-sm">
                                    <p className="font-medium text-slate-600 text-base">{item.product?.name || "Product"}</p>
                                    <p>{currency}{item.price} Qty : {item.quantity} </p>
                                    <p className="mb-1">{new Date(order.createdAt).toDateString()}</p>
                                    <div>
                                        {ratings.find(rating => order.id === rating.orderId && item.product?.id === rating.productId)
                                            ? <Rating value={ratings.find(rating => order.id === rating.orderId && item.product?.id === rating.productId).rating} />
                                            : <button onClick={() => setRatingModal({ orderId: order.id, productId: item.product?.id })} className={`text-green-500 hover:bg-green-50 transition ${order.status !== "DELIVERED" && 'hidden'}`}>Rate Product</button>
                                        }</div>
                                    {ratingModal && <RatingModal ratingModal={ratingModal} setRatingModal={setRatingModal} />}
                                </div>
                            </div>
                            );
                        })}
                    </div>
                </td>

                <td className="text-center max-md:hidden">{currency}{order.total}</td>

                <td className="text-left max-md:hidden">
                    <p>{order.address?.name || "Customer"}, {order.address?.street || ""},</p>
                    <p>{order.address?.city || ""}, {order.address?.state || ""}, {order.address?.zip || ""}, {order.address?.country || ""},</p>
                    <p>{order.address?.phone || ""}</p>
                </td>

                <td className="text-left space-y-2 text-sm max-md:hidden">
                    <div
                        className={`flex items-center justify-center gap-1 rounded-full p-1 ${order.status === 'confirmed'
                            ? 'text-yellow-500 bg-yellow-100'
                            : order.status === 'delivered'
                                ? 'text-green-500 bg-green-100'
                                : 'text-slate-500 bg-slate-100'
                            }`}
                    >
                        <DotIcon size={10} className="scale-250" />
                        {order.status.split('_').join(' ').toLowerCase()}
                    </div>
                </td>

                {/* Delete button column */}
                <td className="text-center pl-4">
                    {canDelete && (
                        <button
                            onClick={handleDelete}
                            disabled={deleting}
                            title="Delete order"
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-500 border border-red-200 rounded-full hover:bg-red-50 transition disabled:opacity-50"
                        >
                            <Trash2 size={13} />
                            {deleting ? "Deleting..." : "Delete"}
                        </button>
                    )}
                </td>
            </tr>
            {/* Mobile */}
            <tr className="md:hidden">
                <td colSpan={5}>
                    <p>{order.address.name}, {order.address.street}</p>
                    <p>{order.address.city}, {order.address.state}, {order.address.zip}, {order.address.country}</p>
                    <p>{order.address.phone}</p>
                    <br />
                    <div className="flex items-center justify-between">
                        <span className='text-center px-6 py-1.5 rounded bg-green-100 text-green-700' >
                            {order.status.replace(/_/g, ' ').toLowerCase()}
                        </span>
                        {canDelete && (
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-500 border border-red-200 rounded-full hover:bg-red-50 transition disabled:opacity-50"
                            >
                                <Trash2 size={12} />
                                {deleting ? "Deleting..." : "Delete"}
                            </button>
                        )}
                    </div>
                </td>
            </tr>
            <tr>
                <td colSpan={5}>
                    <div className="border-b border-slate-300 w-6/7 mx-auto" />
                </td>
            </tr>
        </>
    )
}

export default OrderItem
