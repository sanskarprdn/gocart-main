import { SquarePenIcon, XIcon } from 'lucide-react';
import React, { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { useUser } from '@/lib/auth';
import { clearCart } from '@/lib/features/cart/cartSlice';

const EMPTY_ADDRESS = { name: '', email: '', street: '', city: '', state: '', zip: '', country: '', phone: '' };

const OrderSummary = ({ totalPrice, items }) => {

    const { user } = useUser();
    const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '$';

    const router = useRouter();
    const dispatch = useDispatch();

    const addressList = useSelector(state => state.address.list);

    const [paymentMethod, setPaymentMethod] = useState('COD');
    const [selectedAddress, setSelectedAddress] = useState(null);
    const [manualAddress, setManualAddress] = useState(EMPTY_ADDRESS);
    const [mode, setMode] = useState('select'); // 'select' | 'manual'
    const [couponCodeInput, setCouponCodeInput] = useState('');
    const [coupon, setCoupon] = useState('');

    const handleManualChange = (e) => {
        setManualAddress(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleCouponCode = async (event) => {
        event.preventDefault();
        try {
            const res = await fetch(`/api/coupon/check?code=${couponCodeInput}`)
            const data = await res.json()
            if (!data.success) throw new Error(data.message)
            setCoupon(data.coupon)
            toast.success(`Coupon applied! ${data.coupon.discount}% off`)
        } catch (err) {
            toast.error(err.message)
            throw err
        }
    }

    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handlePlaceOrder = async (e) => {
        e.preventDefault();

        // Resolve final address: manual entry takes priority
        const finalAddress = mode === 'manual' ? manualAddress : selectedAddress;

        if (!finalAddress || !finalAddress.name || !finalAddress.street) {
            return toast.error('Please enter a delivery address');
        }
        if (items.length === 0) {
            return toast.error('Your cart is empty');
        }

        try {
            const discount = coupon ? (coupon.discount / 100) * totalPrice : 0
            const finalTotal = parseFloat((totalPrice - discount).toFixed(2))

            // Group items by storeId — create one order per store
            const storeGroups = {}
            for (const item of items) {
                const sid = item.storeId
                if (!storeGroups[sid]) storeGroups[sid] = []
                storeGroups[sid].push(item)
            }

            const createdOrderIds = [];

            for (const [storeId, storeItems] of Object.entries(storeGroups)) {
                const storeTotal = storeItems.reduce((s, i) => s + i.price * i.quantity, 0)
                const storeDiscount = coupon ? (coupon.discount / 100) * storeTotal : 0

                const res = await fetch('/api/order/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        userId: user?.id || 'user_guest',
                        userInfo: {
                            name: user?.fullName || 'Guest User',
                            email: user?.primaryEmailAddress?.emailAddress || 'guest@gocart.local',
                            image: user?.imageUrl || ''
                        },
                        storeId,
                        address: {
                            name: finalAddress.name,
                            email: finalAddress.email,
                            street: finalAddress.street,
                            city: finalAddress.city,
                            state: finalAddress.state,
                            zip: finalAddress.zip,
                            country: finalAddress.country,
                            phone: finalAddress.phone,
                        },
                        items: storeItems.map((i) => ({ productId: i.id, name: i.name, description: i.description, category: i.category, images: i.images, quantity: i.quantity, price: i.price })),
                        total: parseFloat((storeTotal - storeDiscount).toFixed(2)),
                        paymentMethod,
                        coupon: coupon ? { code: coupon.code, discount: coupon.discount } : null,
                    }),
                })
                const data = await res.json()
                if (!data.success) throw new Error(data.message)
                createdOrderIds.push(data.order.id)
            }

            if (paymentMethod === 'RAZORPAY') {
                const loaded = await loadRazorpayScript();
                if (!loaded) {
                    throw new Error('Failed to load Razorpay checkout SDK');
                }

                const rpRes = await fetch('/api/razorpay/order', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        orderIds: createdOrderIds,
                        amount: finalTotal,
                    }),
                });
                const rpData = await rpRes.json();
                if (!rpData.success) {
                    throw new Error(rpData.message || 'Failed to create Razorpay order');
                }

                const options = {
                    key: rpData.keyId,
                    amount: rpData.razorpayOrder.amount,
                    currency: rpData.razorpayOrder.currency,
                    name: 'GoCart',
                    description: 'Order Payment',
                    order_id: rpData.razorpayOrder.id,
                    prefill: {
                        name: finalAddress.name || user?.fullName || '',
                        email: finalAddress.email || user?.primaryEmailAddress?.emailAddress || '',
                        contact: finalAddress.phone || '',
                    },
                    handler: async (response) => {
                        try {
                            const verifyRes = await fetch('/api/razorpay/verify', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    razorpay_order_id: response.razorpay_order_id,
                                    razorpay_payment_id: response.razorpay_payment_id,
                                    razorpay_signature: response.razorpay_signature,
                                    orderIds: createdOrderIds,
                                }),
                            });
                            const verifyData = await verifyRes.json();
                            if (!verifyData.success || !verifyData.paid) {
                                return toast.error(verifyData.message || 'Payment verification failed');
                            }
                            dispatch(clearCart());
                            toast.success('Payment successful!');
                            router.push('/orders');
                        } catch {
                            toast.error('Failed to verify payment');
                        }
                    },
                    modal: {
                        ondismiss: () => {
                            toast.error('Payment cancelled');
                        },
                    },
                };

                const rzp = new window.Razorpay(options);
                rzp.open();
                return;
            }

            dispatch(clearCart())
            router.push('/orders')
        } catch (err) {
            toast.error(err.message)
            throw err
        }
    }

    return (
        <div className='w-full max-w-lg lg:max-w-[340px] bg-slate-50/30 border border-slate-200 text-slate-500 text-sm rounded-xl p-7'>
            <h2 className='text-xl font-medium text-slate-600'>Payment Summary</h2>
            <p className='text-slate-400 text-xs my-4'>Payment Method</p>
            <div className='flex gap-2 items-center'>
                <input type="radio" id="COD" onChange={() => setPaymentMethod('COD')} checked={paymentMethod === 'COD'} className='accent-gray-500' />
                <label htmlFor="COD" className='cursor-pointer'>COD</label>
            </div>
            <div className='flex gap-2 items-center mt-1'>
                <input type="radio" id="RAZORPAY" name='payment' onChange={() => setPaymentMethod('RAZORPAY')} checked={paymentMethod === 'RAZORPAY'} className='accent-gray-500' />
                <label htmlFor="RAZORPAY" className='cursor-pointer'>Razorpay Payment</label>
            </div>
            <div className='my-4 py-4 border-y border-slate-200 text-slate-400'>
                <div className='flex items-center justify-between mb-3'>
                    <p className='text-slate-500 font-medium'>Delivery Address</p>
                    <div className='flex gap-2 text-xs'>
                        {addressList.length > 0 && (
                            <button
                                type='button'
                                onClick={() => { setMode('select'); setManualAddress(EMPTY_ADDRESS); }}
                                className={`px-2.5 py-1 rounded-full border transition ${mode === 'select' ? 'bg-slate-700 text-white border-slate-700' : 'border-slate-300 hover:border-slate-500'}`}
                            >Saved</button>
                        )}
                        <button
                            type='button'
                            onClick={() => { setMode('manual'); setSelectedAddress(null); }}
                            className={`px-2.5 py-1 rounded-full border transition ${mode === 'manual' ? 'bg-slate-700 text-white border-slate-700' : 'border-slate-300 hover:border-slate-500'}`}
                        >Enter manually</button>
                    </div>
                </div>

                {/* Saved address dropdown */}
                {mode === 'select' && (
                    <div>
                        {selectedAddress ? (
                            <div className='flex gap-2 items-center text-sm'>
                                <p>{selectedAddress.name}, {selectedAddress.street}, {selectedAddress.city}, {selectedAddress.state} {selectedAddress.zip}</p>
                                <SquarePenIcon onClick={() => setSelectedAddress(null)} className='cursor-pointer shrink-0' size={15} />
                            </div>
                        ) : (
                            <select
                                className='border border-slate-300 p-2 w-full outline-none rounded text-sm text-slate-600'
                                onChange={(e) => setSelectedAddress(e.target.value ? addressList[e.target.value] : null)}
                                defaultValue=""
                            >
                                <option value="">— Select a saved address —</option>
                                {addressList.map((address, index) => (
                                    <option key={index} value={index}>{address.name}, {address.city}, {address.state}, {address.zip}</option>
                                ))}
                            </select>
                        )}
                    </div>
                )}

                {/* Manual inline address form */}
                {mode === 'manual' && (
                    <div className='flex flex-col gap-2 mt-1'>
                        <input name='name' value={manualAddress.name} onChange={handleManualChange} placeholder='Full name' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                        <input name='email' value={manualAddress.email} onChange={handleManualChange} placeholder='Email' type='email' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                        <input name='street' value={manualAddress.street} onChange={handleManualChange} placeholder='Street address' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                        <div className='flex gap-2'>
                            <input name='city' value={manualAddress.city} onChange={handleManualChange} placeholder='City' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                            <input name='state' value={manualAddress.state} onChange={handleManualChange} placeholder='State' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                        </div>
                        <div className='flex gap-2'>
                            <input name='zip' value={manualAddress.zip} onChange={handleManualChange} placeholder='ZIP code' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                            <input name='country' value={manualAddress.country} onChange={handleManualChange} placeholder='Country' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                        </div>
                        <input name='phone' value={manualAddress.phone} onChange={handleManualChange} placeholder='Phone number' required className='border border-slate-200 rounded px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-slate-400 w-full' />
                    </div>
                )}
            </div>
            <div className='pb-4 border-b border-slate-200'>
                <div className='flex justify-between'>
                    <div className='flex flex-col gap-1 text-slate-400'>
                        <p>Subtotal:</p>
                        <p>Shipping:</p>
                        {coupon && <p>Coupon:</p>}
                    </div>
                    <div className='flex flex-col gap-1 font-medium text-right'>
                        <p>{currency}{totalPrice.toLocaleString()}</p>
                        <p>Free</p>
                        {coupon && <p>{`-${currency}${(coupon.discount / 100 * totalPrice).toFixed(2)}`}</p>}
                    </div>
                </div>
                {
                    !coupon ? (
                        <form onSubmit={e => toast.promise(handleCouponCode(e), { loading: 'Checking Coupon...' })} className='flex justify-center gap-3 mt-3'>
                            <input onChange={(e) => setCouponCodeInput(e.target.value)} value={couponCodeInput} type="text" placeholder='Coupon Code' className='border border-slate-400 p-1.5 rounded w-full outline-none' />
                            <button className='bg-slate-600 text-white px-3 rounded hover:bg-slate-800 active:scale-95 transition-all'>Apply</button>
                        </form>
                    ) : (
                        <div className='w-full flex items-center justify-center gap-2 text-xs mt-2'>
                            <p>Code: <span className='font-semibold ml-1'>{coupon.code.toUpperCase()}</span></p>
                            <p>{coupon.description}</p>
                            <XIcon size={18} onClick={() => setCoupon('')} className='hover:text-red-700 transition cursor-pointer' />
                        </div>
                    )
                }
            </div>
            <div className='flex justify-between py-4'>
                <p>Total:</p>
                <p className='font-medium text-right'>{currency}{coupon ? (totalPrice - (coupon.discount / 100 * totalPrice)).toFixed(2) : totalPrice.toLocaleString()}</p>
            </div>
            <button onClick={e => toast.promise(handlePlaceOrder(e), { loading: 'placing Order...' })} className='w-full bg-slate-700 text-white py-2.5 rounded hover:bg-slate-900 active:scale-95 transition-all'>Place Order</button>

        </div>
    )
}

export default OrderSummary